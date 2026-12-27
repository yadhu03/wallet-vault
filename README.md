# Wallet Vault

Mobile-friendly manual wallet tracker with a ₹9,000 KYT TT-Revo goal for January–March 2027. No bank connection or API keys required.

## Run locally

From this directory run `python3 -m http.server 8080` and open http://localhost:8080 in a browser. No build or dependency installation is required.

## Save your history

Transactions live in browser local storage. Before changing devices, browsers or website addresses, choose Settings → Back up JSON. Open the new copy and restore the backup in Settings. Restore replaces the records there. Keep backups private and out of Git.

## GitHub

If you downloaded the ZIP, extract it and open the folder in a terminal. Run `git clone wallet-vault.bundle source` to recover the repository with its first commit. From inside source, remove the local bundle remote with `git remote remove origin`. With GitHub CLI installed and signed in, run `gh repo create wallet-vault --private --source=. --remote=origin --push`.

The hosted Wallet Vault and this standalone source are independent. Pushing to GitHub does not deploy changes to your private site.
