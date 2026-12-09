# Soutenance — TravelMind

Deck de soutenance du mini-projet Machine Learning.

- **Fichier à présenter :** `TravelMind_Soutenance.pptx` (20 diapositives, 16:9)
- **Généré par :** `build_deck.py`
- **Ancien deck automatique (modèle 1 uniquement) :** `association_rules_overview.pptx`, conservé pour historique

## Régénérer

```bash
source .venv/bin/activate
python3 reports/presentation/build_deck.py
```

Le script relit les figures de `reports/figures/report/` et les captures de
`docs/screenshots/`. Les chiffres doivent être mis à jour à la main dans le script
si un modèle est réentraîné.

## Déroulé (environ 22 minutes)

| # | Diapositive | Durée |
| --- | --- | --- |
| 1 | Titre et démonstration | 30 s |
| 2 | Plan | 40 s |
| 3 | Contexte et objectifs | 1 min |
| 4 | Jeu de données | 1 min |
| 5 | Pipeline hors ligne / en ligne | 1 min 15 |
| 6 | Modèle 1 — principe | 1 min 30 |
| 7 | Modèle 1 — 54 configurations | 1 min 30 |
| 8 | Modèle 1 — résultats | 1 min 30 |
| 9 | Modèle 1 — règle et score | 1 min 15 |
| 10 | Modèle 2 — bandes et test | 1 min 30 |
| 11 | Modèle 2 — résultats et stabilité | 1 min 30 |
| 12 | Comparaison des deux modèles | 1 min |
| 13 | Application — accueil | 1 min |
| 14 | Application — recommandation | 1 min 15 |
| 15 | Architecture et API | 1 min |
| 16 | Qualité et déploiement | 1 min 15 |
| 17 | Limites et perspectives | 1 min |
| 18 | Bilan | 1 min |
| 19 | Répartition du travail | 45 s |
| 20 | Merci et questions | 30 s |

Chaque diapositive contient des **notes de présentation** dans le fichier PowerPoint
(onglet « Notes ») avec la durée cible et les phrases clés.

## Version courte (15 minutes)

Si le créneau est plus court : enchaîner le plan en une phrase (diapositive 2), garder
les diapositives 8, 9, 11 et 14 comme cœur de la démonstration, et résumer les
diapositives 15 et 16 à l'oral. Les notes signalent les phrases à ne pas sacrifier.

## Conseils

- Ouvrir le deck en mode **Présentateur** pour voir les notes et le chronomètre.
- Sur la diapositive 8, l’étoile de la figure marque la configuration retenue.
- La démonstration en ligne est sur `travelmind-5vv1.onrender.com` : la première
  requête peut prendre quelques secondes si l’instance gratuite est endormie.
- En cas de question sur un chiffre, le rapport PDF et le dépôt font foi.
