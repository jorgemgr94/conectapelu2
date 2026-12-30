---
name: screen-states
description: Decide what a screen says and offers in its unusual states (first use, nothing found, no longer available, failure, no permission) before building it, and check them after. Use when adding or changing a page, list, form or message a person sees.
---

A list with no items is not one state. The query returns the same empty result for different reasons,
and a message that fits one of them is false in the others.

## Before writing the screen

1. Say who opens it, what they did before and what they want to do next.
2. List every way a person can reach it with nothing, less or something else than they expect. Read
   the query: each condition in its `where`, and each status a record can move to later, is a reason
   something can be missing. Check at least:

   | State | Question |
   | --- | --- |
   | First use | Do they know what this is for and how to start? |
   | Nothing found | Which filter or search caused it, and how do they remove it? |
   | Existed before | Something they saved, sent or opened is gone or changed. Do they know it was not their mistake? |
   | Some are missing | Is the rest still correct, and does the count match what they see? |
   | Failure | Is it clear whether their work was saved, and can they try again? |
   | No permission | What can this role do here? Are controls they cannot use absent? |

3. Write the message and one next action for each. Two states may share a message only if every word
   is true in both. If the screen cannot tell them apart, get the missing fact from the server.
4. Explaining a state is part of the change. A new capability, such as clearing records or a new
   filter, is not: propose it in the pull request.
5. Do not reveal what the person may not know. Say that something is not available, not which record
   or why, when the reason is private.

## After building it

Put real local data in each state, open the screen in both languages at phone and desktop width, and
read it as someone who does not know the code. Check that totals and selected filters agree with the
message next to them. Follow the next action to its end. Keep a test for each state that the server
tells apart.

In the pull request, include the table with the state, how to reach it, the message and the action.
Under it, add one image per changed state: before on the left, after on the right, with the name of the
state as the heading and the same data on both sides.
State which ones you did not open.
