#!/usr/bin/env bash

if [ "$VERCEL_ENV" != "production" ]; then
  echo "Não é produção: sem deploy (a CI já testa a página e a API)."
  exit 0
fi

if git diff --quiet HEAD^ HEAD -- api data lib web vercel.json Gemfile \
  ':!web/e2e' ':!web/*.test.js' ':!web/scripts/lighthouse-summary.mjs' ':!web/lighthouserc.json' \
  ':!web/playwright.config.js' ':!web/eslint.config.js'; then
  echo "Nada da página, da API ou das tabelas mudou: sem deploy."
  exit 0
fi

echo "A página, a API ou as tabelas mudaram: publicando."
exit 1
