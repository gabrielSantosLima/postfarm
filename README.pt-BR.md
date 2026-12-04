<div align="center">

# Postfarm

Uma aplicação web para criar apresentações para posts no LinkedIn.

[![Release](https://img.shields.io/github/v/release/gabrielSantosLima/postfarm?label=release)](https://github.com/gabrielSantosLima/postfarm/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) | [Português (Brasil)](README.pt-BR.md) | [Español](README.es.md)

</div>

O Postfarm é uma aplicação web para criar apresentações para posts no LinkedIn. É voltada para criadores e profissionais de marketing do LinkedIn que querem transformar ideias em apresentações claras e prontas para publicar.

## Publicação de versões

As versões são publicadas manualmente pela GitHub Action `Release`. O workflow resolve a próxima tag `vX.Y.Z` a partir dos Conventional Commits e gera as notas da versão.

```bash
gh workflow run release.yml -f bump=minor -f summary="..."
```

A primeira versão é `v0.1.0`.

## Licença

Este projeto está licenciado sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE) para mais detalhes.
