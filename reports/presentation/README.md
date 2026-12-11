# Soutenance — TravelMind

Decks de soutenance du mini-projet Machine Learning, en français, 16:9.

## Fichiers

| Fichier | Diapos | Usage |
| --- | --- | --- |
| `TravelMind_Soutenance_Ultime.pptx` | 23 | **Version de référence** : couvre explicitement les 8 points de la fiche projet, avec une diapositive de conformité et une diapositive « meilleur modèle et critères ». |
| `TravelMind_Soutenance.pptx` | 20 | Première version, conservée telle quelle pour historique et comparaison. |
| `association_rules_overview.pptx` | — | Ancien deck automatique (modèle 1 uniquement), conservé pour historique. |

## Régénérer

```bash
source .venv/bin/activate

# 1. Figure avant/après du prétraitement (slide 5)
python3 reports/presentation/make_deck_figures.py

# 2. Deck ultime (23 slides)
python3 reports/presentation/build_deck_ultimate.py

# 3. Deck standard (20 slides)
python3 reports/presentation/build_deck.py
```

Les scripts relisent les figures de `reports/figures/report/`, la figure dédiée de
`reports/figures/deck/` et les captures de `docs/screenshots/`. Les chiffres doivent
être mis à jour à la main dans les scripts si un modèle est réentraîné.

## Déroulé du deck ultime (environ 22–23 minutes)

| # | Diapositive | Durée |
| --- | --- | --- |
| 1 | Titre et démonstration | 30 s |
| 2 | Conformité — 8 exigences, 8 réponses | 45 s |
| 3 | Contexte et objectifs | 45 s |
| 4 | Jeu de données | 45 s |
| 5 | Prétraitement — avant / après | 1 min 15 |
| 6 | Pipeline hors ligne / en ligne | 45 s |
| 7 | Modèle 1 — principe et mesures | 1 min 30 |
| 8 | Modèle 1 — 54 configurations | 1 min 15 |
| 9 | Modèle 1 — résultats | 1 min 30 |
| 10 | Modèle 1 — règle et score | 1 min 15 |
| 11 | Modèle 2 — bandes et test exact | 1 min 15 |
| 12 | Modèle 2 — résultats et stabilité | 1 min 30 |
| 13 | Comparaison des deux modèles | 1 min |
| 14 | Meilleur modèle et critères | 1 min 15 |
| 15 | Application — accueil | 45 s |
| 16 | Application — recommandation | 1 min 15 |
| 17 | Architecture et API | 45 s |
| 18 | Qualité et déploiement | 1 min |
| 19 | Livrables et parcours de démo | 45 s |
| 20 | Limites et perspectives | 45 s |
| 21 | Bilan — 8/8 | 45 s |
| 22 | Répartition du travail | 45 s |
| 23 | Merci et questions | 30 s |

Chaque diapositive contient des **notes de présentation** dans le fichier PowerPoint
(onglet « Notes ») avec la durée cible et les phrases clés.

## Version courte (15 minutes)

Enchaîner la slide 2 en une phrase, puis garder comme cœur de démonstration les
slides **5** (avant/après), **9** (résultats M1), **10** (règle et score),
**12** (résultats M2), **14** (meilleur modèle), **16** (recommandation) et
**21** (bilan). Résumer les slides 6, 17 et 18 à l'oral : pipeline, architecture
et qualité. Les notes signalent les phrases à ne pas sacrifier.

## Conseils

- Ouvrir le deck en mode **Présentateur** pour voir les notes et le chronomètre.
- Sur la slide 2, la dernière colonne indique où vérifier chaque exigence de la fiche.
- Sur la slide 9, l’étoile de la figure marque la configuration retenue.
- Sur la slide 14, la réponse au point « meilleur modèle et critères » est explicite :
  M1 prédit et est déployé ; M2 éclaire le climat et ne classe pas les villes.
- La démonstration en ligne est sur `travelmind-5vv1.onrender.com` : la première
  requête peut prendre quelques secondes si l’instance gratuite est endormie.
- En cas de question sur un chiffre, le rapport PDF et le dépôt font foi.
