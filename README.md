# VERSUS

**Prompt Engineering Arena on GenLayer StudioNet**

Stake GEN on your prompting skill. Two competitors submit different prompts for the same task. An AI arbiter under validator consensus judges which output is superior. The winner takes the entire pot.

[Live dApp](https://abstrusimad.github.io/versus-genlayer/) | [Contract](https://genlayer-explorer.vercel.app/address/0xDF496cc675A3EE0b150cea828Ce5728dcF3b616E) | [Deploy TX](https://genlayer-explorer.vercel.app/tx/0x92a689dd9bc03f2f000114d69053c0eecd2231f8ea8223353dd8059388bc85d2)

**Network:** GenLayer StudioNet (gasless, testnet only)

---

## Overview

Versus is a decentralized prompt engineering competition built on GenLayer. A prompter creates a challenge by defining a task and submitting their best prompt, staking GEN on their ability. A challenger matches the stake with their own prompt for the same task. The AI arbiter AXIOM evaluates both prompts under validator consensus across four dimensions: relevance, clarity, creativity, and correctness. The winner takes the combined stake.

### How GenLayer Consensus is Used

The contract uses `gl.vm.run_nondet_unsafe` with a custom validator function:

- **Leader** executes the AI prompt and returns a structured verdict with winner (A/B/DRAW) and numeric scores.
- **Validators** independently re-run the same evaluation.
- **Comparison**: the `winner` field must match exactly across validators. Numeric scores use a tolerance of `max(15, 15% of the higher score)` to prevent UNDETERMINED outcomes from minor LLM variations.

This two-layer design ensures the substantive decision (who wins) requires agreement, while allowing natural variance in scoring.

## Architecture

```
+-------------------+       +-----------------------+
|    Frontend       |       |  Intelligent Contract |
|  (Next.js SPA)    |       |   (VersusArena)       |
|                   |       |                       |
|  Wallet connect   |<-read->  get_duels (paged)    |
|  Duel list/feed   |       |  get_duel (full)      |
|  Create/Join      |<-write-> create_duel          |
|  Judge/Cancel     |       |  join_duel            |
|  Stats display    |       |  judge_duel           |
|  Consensus stage  |       |  cancel_duel          |
|  Toast system     |       |  get_stats            |
+-------------------+       +-----------------------+
```

The frontend is a pure static SPA talking to the chain through `genlayer-js`. No backend, no API keys, no servers.

## Contract Methods

### Write Methods

| Method | Description |
|--------|-------------|
| `create_duel(task, prompt, deadline, stake_atto)` | Create a new duel with task description, your prompt, a deadline timestamp, and stake in atto-GEN |
| `join_duel(duel_id, prompt, stake_atto)` | Challenge an open duel with your prompt, matching the exact stake |
| `judge_duel(duel_id)` | Submit a joined duel for AI judgment under validator consensus |
| `cancel_duel(duel_id)` | Cancel an open duel and refund the stake (creator only) |
| `claim_refund(duel_id)` | Claim refund for an expired open duel (creator only) |

### View Methods

| Method | Description |
|--------|-------------|
| `get_duels(start)` | Paged list of duels (20 per page, excludes prompts for efficiency) |
| `get_duel(duel_id)` | Full duel details including both prompts |
| `get_stats()` | Aggregate statistics (total, judged, cancelled, active) |
| `get_chronicle(start)` | Paged event log of judged duels |
| `get_user_duels(address, start)` | Duels where the address is creator or challenger |

## Frontend

**Stack:** Next.js 14 (App Router, static export), TypeScript, genlayer-js, lucide-react

**Design:** Brutalist poster aesthetic - pure black background, acid chartreuse accent, Archivo Black display type, zero border radius, 3px solid borders, kinetic typography, floating island header.

**Key UX Decisions:**
- Single canvas layout: the duel arena is the entire viewport
- Staged consensus display: during AI judgment, the real validator lifecycle is surfaced as theater
- Leader draft preview: the AI's draft verdict is shown mid-consensus as a preview
- Polling discipline: 90-second view polls, paused during transactions; tx polling uses `gen_getTransactionByHash` (no GenVM execution) at 8-second intervals

## Quick Start

```bash
git clone https://github.com/AbstrusImad/versus-genlayer.git
cd versus-genlayer/frontend
npm install
npm run dev
```

Open http://localhost:3000/versus-genlayer/

## Deploy

The contract is deployed on GenLayer StudioNet:

```bash
genlayer network set studionet
genlayer deploy --contract contracts/contract.py
```

Frontend deploys to GitHub Pages:

```bash
cd frontend
npm run deploy
```

## License

MIT
