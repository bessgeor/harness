# The harness finds a goal's guards and shows them with the goal

Origin: explicit

## Why

A goal can name guards, but a person would have to think of them. George wants for each goal "what protects us from
failure (incl unrelated to success metric areas)". What a goal could harm far from its subject is what nobody thinks of,
so a program has to ask for it, area by area.

## What Changes

- Once a goal's intent and decisions are final, a program lists what work toward it could harm: each folder it may
  change, the parts around them, costs, people, safety, the cheapest wrong way to succeed, and what earlier tries broke.
- One job answers each area with a guard, checked by code, or with the reason why there is none. It also lists ways to
  cheat, which developers and reviewers get.
- The program tries every guard on the accepted source: it counts each number twice and refuses one that varies, and it
  runs each named test. A guard that can protect nothing goes back to the job, three times at most.
- The person sees it all in the one look at the goal: the guards with today's numbers, what is left without one and why,
  and the ways to cheat. When any of it changes, they are asked again.
- The plan, the tasks and the goal's end are held to the guards that were found, over all threads.

## Impact

- Area: only goals that name the engine. No goal does yet.
- One more job for each goal, `goal-define` with the prompt `guards-v1`. The prompt for a person's change (`intent-v3`)
  says that their words on guards are worked in by that job.
- Not here: writing a test or a block that is missing (the area stays open and says so), the trial that a guard notices
  harm, and numbers that vary by chance.
