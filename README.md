# TROIS.ID → Discord

Affiche sur ton profil Discord le morceau que tu écoutes sur [trois.id](https://trois.id) : titre, artiste, album, barre de progression, et deux boutons (Listen on TROIS.ID, Search on YouTube).

Un userscript lit ce qui joue sur trois.id et l'envoie à un petit serveur Node.js en local (`127.0.0.1:9877`), qui met à jour la présence via Discord Desktop. Rien ne sort de ta machine.

Il te faut :

- [Node.js](https://nodejs.org/) 18 ou plus
- Discord Desktop, ouvert et connecté (la Rich Presence ne marche pas sur Discord web ou mobile)
- Tampermonkey ([Chrome](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo) / [Firefox](https://addons.mozilla.org/fr/firefox/addon/tampermonkey/))

## 1. Créer l'application Discord

1. Va sur https://discord.com/developers/applications, **New Application**, mets le nom que tu veux.
2. Note l'**Application ID** (page General Information).
3. Dans **Rich Presence > Art Assets**, ajoute une image nommée `spk_logo` (le logo `spk.png` du site par exemple). C'est la grande image de la présence.
4. Si tu veux, ajoute aussi deux petites icônes `play` et `pause` pour l'état de lecture.

## 2. Lancer le bridge

```bash
cd server
npm install
cp .env.example .env
```

Mets ton Application ID dans `DISCORD_CLIENT_ID` (fichier `.env`), puis :

```bash
npm start
```

Tu dois voir :

```
[server] En écoute sur http://127.0.0.1:9877
[discord] Connecté en tant que TonPseudo
```

Garde ce terminal ouvert pendant que tu écoutes.

## 3. Installer le userscript

Avec Tampermonkey installé : **[installer le userscript](https://github.com/finism/trois-rpc/raw/main/userscript/trois-rpc.user.js)**, puis **Installer**. Les mises à jour arrivent toutes seules.

<details><summary>À la main</summary>

1. Tampermonkey > **Créer un script**.
2. Remplace le contenu par celui de `userscript/trois-rpc.user.js`.
3. Ctrl+S.

</details>

Va sur https://trois.id, connecte-toi et lance un morceau. Le terminal du bridge affiche :

```
[activity] PRISON DE CHAIR - Femtogo / PRETTY DOLLCORPSE
```

et le morceau apparaît sur ton profil.

## Bon à savoir

- Discord peut afficher « Joue à » au lieu de « Écoute » : l'affichage « Écoute » est réservé à ses partenaires, comme Spotify.
- trois.id ne donne pas de pochette par morceau, la grande image est donc toujours `spk_logo`.
- Après un rechargement de page, le titre revient au prochain heartbeat du site, en quelques secondes.
- La présence s'efface quand l'onglet est fermé, quand le morceau est fini, ou après 20 s sans nouvelles.
- Le bridge n'écoute que sur `127.0.0.1` et doit tourner sur la même machine que Discord.
- Pour le lancer au démarrage de Windows : un `.bat` avec `cd /d "chemin\vers\server" && npm start` dans `shell:startup`. Sur macOS ou Linux, `pm2 start src/index.js --name trois-rpc && pm2 save`.

## Licence

MIT, voir [LICENSE](LICENSE).
