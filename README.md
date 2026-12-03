# Casse-Rayon

Un petit logiciel Windows gratuit qui trouve, dans un rayon, les produits qui font perdre de l'argent à cause de la casse.

- Un seul fichier `.exe` : rien à installer, pas de compte, pas de base de données.
- Tout reste sur votre PC. Le logiciel n'envoie rien sur Internet.

Projet indépendant, sans lien avec l'éditeur de Mercalys ni avec une enseigne. Il est publié tel quel, sans suivi ni garantie.

## Installer

Il faut **Windows 10 ou 11 en 64 bits**, avec Edge ou Chrome.

1. Ouvrez la page [Téléchargements](../../releases/latest).
2. Cliquez sur **CasseRayon.exe**.
3. Créez un dossier, par exemple `Documents\Casse-Rayon`, et mettez-y le fichier.
4. Double-cliquez sur **CasseRayon.exe**.

Windows peut afficher « Windows a protégé votre ordinateur », car le programme n'est pas signé. Si vous l'avez bien téléchargé sur cette page, cliquez sur **Informations complémentaires**, puis **Exécuter quand même**. Sur un PC d'entreprise, demandez d'abord à votre service informatique.

Pour l'essayer sans fichier : **Importer**, puis **Essayer avec un exemple**.

## Utiliser

1. Dans Mercalys, exportez le rapport **« Vente Casse + Dons + Stickage »**, un mois ou une semaine à la fois. Un fichier avec une colonne Année/Mois ou Année/Semaine peut contenir plusieurs périodes.
2. Déposez le fichier (`.xlsx`, `.xls`, `.xlsm` ou `.csv`) dans **Importer**, puis vérifiez le rayon et la période.
3. Ouvrez **Diagnostic** et cliquez sur un produit pour décider quoi faire.
4. Dans **Actions**, créez les fichiers `.LST` ou imprimez la feuille de remplacement.

Colonnes obligatoires : EAN ou ITM8, Libellé, Ventes (Qté), Dons, Casse et Stickage. Pour prévoir la casse, il faut aussi CDT achat et DLV.

## Ce qu'il fait

- Classe les produits : critique, casse anormale, à surveiller, réappro sans vente, à booster...
- Sépare les problèmes d'assortiment et les problèmes de gestion.
- Compare avec l'année d'avant et montre l'évolution.
- Cherche un produit avec une douchette de code-barres.
- Propose des remplaçants si vous chargez un cadencier.
- Exporte en Excel et en `.LST`.

## Le calcul

`perte prévue par colis = colis - ventes par semaine × jours de vie ÷ 7` (jamais moins de 0)

Pour une période terminée, les ventes par semaine viennent des vraies ventes, en moyenne sur 3 périodes. Pour une période en cours, c'est la rotation Mercalys. Les économies affichées sont des estimations : 80 % de la casse moyenne pour un produit supprimé, 60 % s'il est remplacé, 30 % pour une action commerciale, 0 % sinon. Vérifiez toujours un fichier `.LST` avant de l'envoyer.

## Vos données

Elles sont dans `CasseRayon-donnees`, à côté du programme, ou dans `%LOCALAPPDATA%\CasseRayon` si ce dossier est protégé. Pour les sauvegarder : **Réglages**, **Télécharger une sauvegarde**.

**Désinstaller** : supprimez `CasseRayon.exe` et le dossier des données.

## Fabriquer le programme soi-même

Le guide complet, pour Windows et Linux : [Transformer le code en exe](docs/FABRIQUER-L-EXE.md).

La lecture d'Excel utilise [SheetJS](https://sheetjs.com) (licence Apache 2.0, voir `web/LICENCE-SheetJS.txt`).

## Licence

Casse-Rayon est sous [licence MIT](LICENSE). SheetJS garde sa licence Apache 2.0.
