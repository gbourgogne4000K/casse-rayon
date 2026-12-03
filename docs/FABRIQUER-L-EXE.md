# Transformer le code en exe

## L'idée

Casse-Rayon est une page web (`web/`) placée à l'intérieur d'un petit programme C# (`exe/`). Au lancement, le programme :

1. ouvre un serveur visible seulement depuis le PC (`127.0.0.1`), sur un port libre ;
2. affiche la page dans une fenêtre Edge ou Chrome ;
3. enregistre les données dans un fichier JSON ;
4. s'arrête environ 15 secondes après la fermeture de la fenêtre.

| Fichier | Rôle |
|---|---|
| `web/coeur.js` | Lecture des fichiers et calculs |
| `web/app.js` | Écrans |
| `web/xlsx.full.min.js` | Lecture d'Excel (SheetJS 0.20.3) |
| `exe/Program.cs` | Serveur local et enregistrement |
| `exe/CasseRayon.csproj` | Réglages de fabrication |
| `tests/coeur.test.js` | Tests des calculs |

## Ce qu'il faut

- [SDK .NET 8](https://dotnet.microsoft.com/download/dotnet/8.0)
- [Node.js 22](https://nodejs.org), seulement pour les tests
- Internet la première fois : .NET télécharge ses composants Windows

Aucune commande `npm install` n'est nécessaire.

## Sous Windows

Dans PowerShell, depuis le dossier du projet :

```powershell
node --test tests/coeur.test.js
dotnet publish exe/CasseRayon.csproj -c Release -r win-x64 -o dist
```

## Sous Linux

Aucun Windows n'est nécessaire :

```bash
DOTNET=dotnet ./construire.sh
```

Dans les deux cas, le résultat est **`dist/CasseRayon.exe`** (environ 11 Mo).

## Pourquoi un seul fichier

Ces réglages sont dans `CasseRayon.csproj` :

| Réglage | Effet |
|---|---|
| `SelfContained` | .NET est inclus : rien à installer |
| `PublishSingleFile` | Un seul fichier |
| `PublishTrimmed` | Retire ce qui ne sert pas |
| `EnableCompressionInSingleFile` | Réduit la taille |
| `EmbeddedResource` | Met le dossier `web/` dans l'exe |
| `WinExe` | Pas de fenêtre noire |

## Modifier puis refaire

Modifiez `web/` ou `exe/`, puis relancez la fabrication. Un nouveau fichier ajouté dans `web/` est inclus automatiquement. Pour changer la version, modifiez `<Version>` dans `CasseRayon.csproj`.

## Essayer sans ouvrir de fenêtre

```powershell
dist\CasseRayon.exe --sans-fenetre
```

L'adresse à ouvrir est écrite dans `dist\CasseRayon-donnees\ouvert.txt`. Sans page ouverte, le programme s'arrête après 2 minutes. Une erreur au démarrage est notée dans `erreur.txt`, dans le même dossier.

## Fabrication automatique

À chaque envoi sur GitHub, `.github/workflows/exe.yml` lance les tests, fabrique l'exe sous Windows et vérifie qu'il démarre. L'exe se récupère dans l'onglet **Actions** (compte GitHub nécessaire). Les versions publiées restent dans **Releases**.

## Signature

L'exe n'est pas signé, donc Windows peut afficher un avertissement. Pour le signer, il faut un certificat de signature de code et l'outil `signtool`.
