import { globSync, readFileSync } from 'node:fs';
import ts from 'typescript';
import { expect, it } from 'vitest';

type Tag = ts.JsxOpeningElement | ts.JsxSelfClosingElement;

const isTag = (node: ts.Node): node is Tag =>
  ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node);

const attribute = (tag: Tag, name: string) =>
  tag.attributes.properties.find((item) => item.name?.getText() === name)?.getText();

/** `<Trigger asChild><Button /></Trigger>` gives the button its behavior. */
function getsBehaviorFromParent(tag: Tag) {
  const element = ts.isJsxOpeningElement(tag) ? tag.parent : tag;
  let parent = element.parent;
  while (ts.isJsxExpression(parent) || ts.isParenthesizedExpression(parent)) parent = parent.parent;
  return ts.isJsxElement(parent) && attribute(parent.openingElement, 'asChild') !== undefined;
}

/** Buttons and links that a person can press and that do nothing. */
function deadControls(file: string, code: string): string[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (isTag(node)) {
      const name = node.tagName.getText();
      const spread = node.attributes.properties.some(ts.isJsxSpreadAttribute);
      const deadButton =
        ['button', 'Button'].includes(name) &&
        !spread &&
        !['onClick', 'formAction', 'asChild'].some((key) => attribute(node, key)) &&
        attribute(node, 'type') !== 'type="submit"' &&
        !getsBehaviorFromParent(node);
      const deadLink = ['a', 'Link'].includes(name) && attribute(node, 'href') === 'href="#"';
      if (deadButton || deadLink) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push(`${file}:${line + 1} <${name}>`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

it('recognizes a control that does nothing', () => {
  const check = (jsx: string) => deadControls('example.tsx', `const view = ${jsx};`);
  expect(check('<div><Button>Filter</Button><Link href="#">More</Link></div>')).toHaveLength(2);
  expect(check('<Button type="button">Save</Button>')).toHaveLength(1);
  expect(
    check(`<form>
      <Button type="submit">Send</Button>
      <Button onClick={open}>Open</Button>
      <Button asChild><Link href="/pets">Pets</Link></Button>
      <DialogTrigger asChild><Button>Remove</Button></DialogTrigger>
    </form>`),
  ).toEqual([]);
});

it('every button and link does something', () => {
  const files = globSync('src/**/*.tsx');
  expect(files.length).toBeGreaterThan(50);
  expect(files.flatMap((file) => deadControls(file, readFileSync(file, 'utf8')))).toEqual([]);
});
