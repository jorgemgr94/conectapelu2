import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it } from 'vitest';

type Tag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

const isTag = (node: ts.Node): node is Tag =>
  ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);

const attribute = (tag: Tag, name: string) =>
  tag.attributes.properties.find(
    (item): item is ts.JsxAttribute => ts.isJsxAttribute(item) && item.name.getText() === name,
  );

/** The text of `name="text"`, `name={"text"}` or `` name={`text`} ``. */
function text(tag: Tag, name: string) {
  const value = attribute(tag, name)?.initializer;
  const literal = value && ts.isJsxExpression(value) ? value.expression : value;
  return literal && ts.isStringLiteralLike(literal) ? literal.text : undefined;
}

/** A form, a trigger with `asChild`, or a component that receives the button may give it behavior. */
function getsBehaviorFromParent(tag: Tag) {
  for (let node: ts.Node = tag.parent; node; node = node.parent) {
    if (ts.isJsxAttribute(node)) return true;
    if (!ts.isJsxElement(node) || node.openingElement === tag) continue;
    const { openingElement } = node;
    if (attribute(openingElement, 'asChild')) return true;
    if (openingElement.tagName.getText() === 'form' && text(tag, 'type') !== 'button') return true;
  }
  return false;
}

const isHandler = (item: ts.JsxAttributeLike) =>
  // Spread props may bring a handler.
  ts.isJsxSpreadAttribute(item) ||
  /^(on[A-Z]|asChild$|disabled$|form|popoverTarget|command)/.test(item.name.getText());

/** Buttons and links that a person can press and that do nothing. When in doubt, it accepts them. */
function deadControls(file: string, code: string): string[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (isTag(node) && !node.attributes.properties.some(isHandler)) {
      const name = node.tagName.getText();
      const type = attribute(node, 'type');
      const deadButton =
        ['button', 'Button'].includes(name) &&
        (!type || ['button', 'submit'].includes(text(node, 'type') ?? '')) &&
        !getsBehaviorFromParent(node);
      if (deadButton || (['a', 'Link'].includes(name) && text(node, 'href') === '#')) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push(`${file}:${line + 1} <${name}>`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

it.each([
  '<Button>Filter</Button>',
  '<Button type="button">Save</Button>',
  '<form><Button type="button">Add</Button></form>',
  '<Button type="submit">Save</Button>',
  '<Card><button className="absolute"><Heart /></button></Card>',
  '<Link href="#">More</Link>',
  '<a href={`#`}>More</a>',
])('reports %s', (jsx) => {
  expect(deadControls('example.tsx', `const view = ${jsx};`)).toHaveLength(1);
});

it.each([
  '<form><Button>Send</Button></form>',
  '<form><Button type="submit">Send</Button></form>',
  '<Button type="submit" form="pet">Send</Button>',
  '<Button type={type}>Send</Button>',
  '<Button onClick={open}>Open</Button>',
  '<Button disabled>Soon</Button>',
  '<Button {...props} />',
  '<Button asChild><Link href="/pets">Pets</Link></Button>',
  '<DialogTrigger asChild>{editing ? <Button>Edit</Button> : <Button>Add</Button>}</DialogTrigger>',
  '<Dialog trigger={<Button>Open</Button>} />',
  '<a href="#pets">Pets</a>',
])('accepts %s', (jsx) => {
  expect(deadControls('example.tsx', `const view = ${jsx};`)).toEqual([]);
});

it('every button and link does something', () => {
  const files = globSync('src/**/*.tsx');
  expect(files.length).toBeGreaterThan(50);
  expect(files.flatMap((file) => deadControls(file, readFileSync(file, 'utf8')))).toEqual([]);
});
