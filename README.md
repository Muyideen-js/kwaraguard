# KwaraGuard

A voice-first crime reporting prototype for Kwara State, in Yoruba and English. A resident speaks or types what happened, an AI agent turns it into a structured report, and officers see it land on a map.

Built for the Kwara AI Summit 2.0 hackathon, Govern track. All reports are fictional. It is not connected to the police.

## Run it

```
npm install
npm start
```

Open http://localhost:4173 in Chrome. It works with no keys, using simple offline rules. To use real AI, copy `.env.example` to `.env` and add:

| Key | What it turns on |
| --- | --- |
| `ANTHROPIC_API_KEY` | Claude for translating, classifying, extracting and summarising |
| `SPITCH_API_KEY` | Yoruba and English speech to text |

The label at the top right of the app says which one is running. Restart after changing `.env`.

## How the agent works

Each step is its own call, with its own prompt, and its output feeds the next. The panel beside the chat and the server log both show every step.

1. **Transcribe** the voice note
2. **Translate** Yoruba to English, skipped for English
3. **Classify** the crime type
4. **Extract** the place and time
5. **Summarise** into the record officers read

Between 4 and 5 the agent makes one decision. If the place is missing, or it is unclear what happened, it asks the resident one question and runs again.

The resident checks the result and taps send. Nothing reaches the dashboard without that.

## Commands

| Command | What it does |
| --- | --- |
| `npm test` | Tests, with no key or network needed |
| `npm run try` | Runs sample reports through the agent and prints each step |
| `npm run seed` | Rebuilds the fictional sample reports |

**Reset demo**, at the bottom of the dashboard, removes live reports and restores the samples.

## Data credits

Map: OpenStreetMap contributors. Place coordinates: OpenStreetMap, looked up with Nominatim. LGA outlines: geoBoundaries (CC BY 4.0), from GRID3.
