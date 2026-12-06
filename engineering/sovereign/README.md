# SOVEREIGN TEST delivery review

This optional engineering command uses Fleet’s existing evidence worker to
verify the byte inventory and runs the reviewed, installed Alpha catalog
inspector on the review machine. It checks that the selected compiler order
and original return belong to the same Alpha handoff. The reviewer retains
the resulting report, checks that the commissioned acceptance criteria were
met, and reviews the separate native wallet decision.

Install Fleet’s existing locked runtime dependencies and supply a reviewed
Alpha installation. Keep the input files on the reviewer’s machine, owned by
that operator and with mode 0600.

```sh
npm ci --prefix fleet --ignore-scripts --omit=dev --no-audit --no-fund
umask 077
node engineering/sovereign/review.mjs /absolute/reviewed/alpha/examples/successor-alpha/native-cli.mjs \
  work-order.json handoff.json return.json alpha-manifest.json > fleet-review.json
```

The report has the exact work-order and manifest digests. It expresses
technical recomputation and custody. The named reviewer approves or rejects
through their own SOVEREIGN wallet. Keep each participant’s signing material
with that participant.

## Révision d’une livraison TEST

L’exploitant utilise une installation Alpha révisée et les fichiers originaux
privés. Fleet recalcule le résultat et vérifie les empreintes des pièces.
Le réviseur vérifie les critères du mandat, puis signe sa décision dans son
portefeuille. [Parcours complet](https://github.com/MontrealAI/AGIJobManager/blob/main/docs/successor/SOVEREIGN_TEST.md)
