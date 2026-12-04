<div align="center">

# Postfarm

Una aplicación web para crear presentaciones para publicaciones de LinkedIn.

[![Release](https://img.shields.io/github/v/release/gabrielSantosLima/postfarm?label=release)](https://github.com/gabrielSantosLima/postfarm/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) | [Português (Brasil)](README.pt-BR.md) | [Español](README.es.md)

</div>

Postfarm es una aplicación web para crear presentaciones para publicaciones de LinkedIn. Está dirigida a creadores y profesionales de marketing de LinkedIn que quieren convertir ideas en presentaciones claras y listas para publicar.

## Publicación de versiones

Las versiones se publican manualmente mediante la GitHub Action `Release`. El workflow resuelve la siguiente etiqueta `vX.Y.Z` a partir de los Conventional Commits y genera las notas de la versión.

```bash
gh workflow run release.yml -f bump=minor -f summary="..."
```

La primera versión es `v0.1.0`.

## Licencia

Este proyecto está licenciado bajo la licencia MIT. Consulta el archivo [LICENSE](LICENSE) para más detalles.
