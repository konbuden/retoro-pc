# 雪灯りの街 — Asset credits

## Photographic PBR textures and HDR lighting

The following photographic assets are provided by [Poly Haven](https://polyhaven.com/). Poly Haven releases its HDRIs and textures under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), permitting modification and redistribution, including in commercial projects. See the [official asset license](https://polyhaven.com/license).

The original 1K files are bundled locally so playing does not contact an asset CDN. Download URLs, original byte sizes, integrity checksums, and local paths are retained in [asset-manifest.json](asset-manifest.json). Diffuse maps use sRGB; OpenGL normal and roughness maps contain linear data.

| Use | Asset | Authors | Included maps |
| --- | --- | --- | --- |
| snow | [snow_02](https://polyhaven.com/a/snow_02) | Rob Tuytel | Diffuse JPG · OpenGL normal JPG · roughness JPG |
| road | [asphalt_snow](https://polyhaven.com/a/asphalt_snow) | eye-candy.xyz | Diffuse JPG · OpenGL normal JPG · roughness JPG |
| wood | [weathered_brown_planks](https://polyhaven.com/a/weathered_brown_planks) | Dimitrios Savva, Rico Cilliers | Diffuse JPG · OpenGL normal JPG · roughness JPG |
| plaster | [white_plaster_rough_02](https://polyhaven.com/a/white_plaster_rough_02) | Rob Tuytel | Diffuse JPG · OpenGL normal JPG · roughness JPG |
| environment | [snow_field_2_puresky](https://polyhaven.com/a/snow_field_2_puresky) | Jarod Guest, Sergej Majboroda | Radiance HDR |

Sources were verified through the official `api.polyhaven.com/files/{id}` and `api.polyhaven.com/info/{id}` endpoints. Files are unchanged from their original downloads. The environment is an overcast winter sky, used for reflections and ambient lighting.

## Rendering library

[Three.js](https://threejs.org/) is distributed under the MIT license. Its license text is included in [vendor/THREE-LICENSE.txt](vendor/THREE-LICENSE.txt).

The town layout, signs, interface, procedural soundscape, and other generated geometry are original to this project. The town is fictional and is inspired by Sakata; these assets are materials, not photographs of Sakata.
