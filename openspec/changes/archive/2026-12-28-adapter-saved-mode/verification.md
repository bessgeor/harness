# Verification

- `adapter.test.ts`: the sample project's value; a mode that only `savedMode` or only `forms` names, and an element that is no XML name, are refused; an adapter without the value stays valid; a project without an original can't hold it.
- The tests of the adapter, app names, project root, options, a goal without an original and the scratch project pass (40), as do the type check and `ci:test`.
- Not run: the capture tool, which is not changed and does not read the value yet.
