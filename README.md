<div align="center">

# Postfarm

A web application for creating presentations for LinkedIn posts.

[![Release](https://img.shields.io/github/v/release/gabrielSantosLima/postfarm?label=release)](https://github.com/gabrielSantosLima/postfarm/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) | [Português (Brasil)](README.pt-BR.md) | [Español](README.es.md)

</div>

Postfarm is a web application for creating presentations for LinkedIn posts. It is aimed at LinkedIn creators and marketers who want to turn ideas into clear, publishable slide decks.

## Releasing

Releases are cut through the manual `Release` GitHub Action. The workflow resolves the next `vX.Y.Z` tag from Conventional Commits and generates the release notes.

```bash
gh workflow run release.yml -f bump=minor -f summary="..."
```

The first release is `v0.1.0`.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
