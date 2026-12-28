# Design

- **Where.** Not in the capture runner: its hash is part of every capture's key, so each case would be taken again everywhere. A
  PC draws its first text once after a start, and the retake there shows it as what it is.
- **What is drawn.** All printable letters in the default font of Windows Forms, in the sizes and styles an app gets when it sets
  none, turned to both sides. The script knows nothing of the app under test.
- **Not chosen:** a launch of the app before the work, which takes a minute and would have to find a case with such a text; and
  any tolerance or ignored area in the comparison.
- **Limit.** Another font or size could behave the same way. Then the original differs from itself again, and the job that stores
  its pictures names the case.
