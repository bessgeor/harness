# Design

- **Three steps instead of one.** Harness first (this change), then the line in Chummer's adapter, then the capture tool with its case format. In every state between them both sides fit together, and the declared mode of a case is checked all the time.
- **Optional for now.** An adapter without the value stays valid until the capture tool needs it. That change makes it required for a project with more than one mode.
- **Same modes as `forms`.** A mode without a form, or a form for a mode no file can have, is a mistake in the adapter, and it is found at the start.
