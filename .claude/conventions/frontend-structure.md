# Structure of the frontend

Build every page of the frontend the same way:

- Types, enum lists and limits come from the generated code. Nothing of
  that kind is written by hand.
- Data is loaded with TanStack Query and shown with `Loaded`, which also
  shows the failure. A list shows its own loading state.
- Data is changed with `useChange`, which lets one change through at a
  time. A change is shown before the answer only per item, and the item
  is blocked until the answer is there.
- Every error is turned into text by `errorText`. "Check your connection"
  is only said when there was no answer, and every code of the backend
  has its own text. An alert goes when the user leaves the page or starts
  the action again.
- Every delete asks first, through `ConfirmDialog`. No `window.confirm`.
- Every form field with a visible label is rendered by `Field` or by a
  component that uses it. Ids come from `useId`.
- A form with changes that are not saved reports them with
  `useUnsavedChanges`.
- When an editor, a dialog or a row disappears, focus goes to the control
  that opened it or to the next row.
- A CSS file of a feature is imported by that feature only. What two
  features need lives in `theme/`, `layout/` or `shared/`. Colors come
  from the tokens, never from raw values.
- One component per file, and no second copy of a function or a
  component.
- Every form trims before it sends. Every value that goes into a path is
  encoded, with `path`.
- Each page sets the page title and works at a width of 400 pixels.
- Each page has a test next to it, which also covers its parts, and at
  least one test per page lets `fetch` reject. A shared component or a
  function with logic has a test of its own.
- The reason of a disabled control is visible text. Heading levels have
  no gaps, and alerts are linked to their inputs.

This applies to everything in `frontend/src/`.

Why: the same loading, error and confirmation code existed up to eight
times with small differences, and most bugs of the old frontend were in
those differences.
