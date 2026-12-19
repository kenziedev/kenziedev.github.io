# 룰렛 포커 · 수정의 숲 v0.10

| 경로 | 원작자 · 출처 | 적용 범위 및 변경 |
|---|---|---|
| grove-game.js · 영웅과 몬스터 | [HexaPixel](https://hexapixel.itch.io/) · [Fantasy Characters](https://hexapixel.itch.io/16x16-animated-fantasy-characters) · [Dark Fantasy RPG Sprites](https://hexapixel.itch.io/dark-fantasy-16x16-sprite-pack-20-characters-32x32-48x48-upscales) | 용병 20종, 적 6종과 방향별 공격 효과 4종. 게임용 동작을 선별하고 영웅의 등급별 윤곽을 합성했다. |
| grove-game.js · 조작과 상태 | HexaPixel · [Menus & HUD](https://hexapixel.itch.io/cozy-pixel-ui-kit) · [Cozy RPG Icons](https://hexapixel.itch.io/200-pixel-art-rpg-icons) · [Farming Pixel UI Kit](https://hexapixel.itch.io/farming-pixel-ui-kit) · [Cozy Bookshop](https://hexapixel.itch.io/pixel-ui-kit-cozy-bookshop) · [Cozy Apothecary](https://hexapixel.itch.io/pixel-ui-kit-cozy-apothecary) | 유료 라이선스로 게임에 내장. 버튼 상태, 창, 리본, 체력, 포격 충전, 대기석, 도감, 마나, 조준 및 메뉴 아이콘에 사용했다. 개별 그래픽의 재배포나 다른 프로젝트에서의 재사용은 해당 라이선스를 별도로 확보해야 한다. |
| v0.9 · grove/units.png, heroes.png, sword.png, mana.png | 0x72 · [Dungeon Tileset II v1.7](https://0x72.itch.io/dungeontileset-ii) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/) | 적의 이동과 대기, 영웅의 4프레임 대기, 무기와 물약. 캐릭터와 장비를 직업별로 조합하고 표시용 외곽선을 더했다. |
| grove/field.png | Jestan · [Classic RPG Tileset](https://jestan.itch.io/classic-rpg) · [동봉 허가문](grove/jestan.txt) · [OpenGameArt](https://opengameart.org/content/classic-rpg-tileset) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 16px 숲과 지면 타일을 골라 사방에서 중앙으로 이어지는 지도로 배치하고 색을 조정했다. |
| grove/crystal.png | Counterplay Games · [OpenDuelyst](https://github.com/open-duelyst/duelyst) · [CC0](quest/license/units.txt) | neutral_monstercrystalwisp의 대기 프레임 발췌 |
| grove/Galmuri11*.woff2 | 이민서(Quiple) · [갈무리](https://github.com/quiple/galmuri) 2.40.3 · [SIL OFL 1.1](grove/OFL.md) | Galmuri11 보통과 굵게 |
| quest/fx, cards, ui | 아래 목록의 Studio Deimos, Skulitom, Kenney | 검격, 화염, 명중, 냉기, 번개와 카드 앞면, 메뉴 아이콘을 재사용했다. |

## 별빛 수성전 v0.8

새 전투의 캐릭터, 배경과 효과는 원본 파일에 포함된 사용 조건을 확인해 사용했다. 아래의 공개 자료는 수정 및 배포가 허용된다. 원본 저작자에게 감사드린다.

| 경로 | 출처 | 사용한 범위와 라이선스 |
|---|---|---|
| quest/units, quest/idle의 용병 20종과 적 | Counterplay Games · [OpenDuelyst 공개 원화](https://github.com/open-duelyst/duelyst/tree/df697549cad25dae6f7a2a863989e2e380841a5b/app/resources/units) | [CC0 1.0](quest/license/units.txt). 스프라이트 시트와 프레임 좌표, 대기 프레임 발췌와 좌우 반전 |
| quest/fx의 frost, circle 이외 13개 | Studio Deimos · [PVFX Foundry](https://nerijs.itch.io/pvfx-foundry) | [CC0 적용 범위](quest/license/effects.txt)에 해당하는 lit/grid 스프라이트 시트와 manifest의 프레임 좌표 |
| quest/fx/frost | Skulitom · [Sword Slash Pixel FX](https://skulitom.itch.io/sword-slash-pixel-fx) | [CC0](quest/license/frost.txt) v2 frost arc |
| quest/fx/circle, quest/idle/circle | Khurdbeen · [Spellspark VFX Free](https://khurdbeen.itch.io/spellspark-free) | [CC0](quest/license/circle.txt) magic circle |
| quest/scenes/dusk | Luis Zuno (@ansimuz) · [Mountain Dusk](https://ansimuz.itch.io/mountain-dusk-parallax-background) | [CC0](quest/license/dusk.txt) 하늘과 산, 나무 레이어 조합 및 가장자리 연장 |
| quest/scenes/stone, night, fort | Luis Zuno (@ansimuz) · [Fort of Illusion](https://opengameart.org/content/fort-of-illusion) | [사용 허가](quest/license/keep.txt) 성채 전경과 석재 타일, 기존 탑과 현수막 및 성문 조립 |
| quest/scenes/forest | Luis Zuno (@ansimuz) · [Forest of Illusion](https://ansimuz.itch.io/sunnyland-forest-of-illusion) | [사용 허가](quest/license/forest.txt) 숲 배경 |
| quest/idle/gem과 back | Sunny Land의 보석과 Kenney Playing Cards Pack의 카드 뒷면 | 아래 원정대 목록의 원본에서 첫 프레임과 카드 영역을 발췌해 정수 배율 확대 |

`quest/sprites.js`와 `quest/company.js`에 캐릭터별 원본 파일명과 좌표가 들어 있다. 스프라이트 애니메이션은 게임에서 프레임을 선택해 재생한다. 효과음은 `quest-sound.js`가 Web Audio로 직접 합성한다. 카드 앞면과 메뉴 아이콘, Jua 글꼴은 기존 원정대 팩을 사용한다.

## 원정대 에셋 출처

글꼴을 제외한 그래픽은 원본 배포처가 공개한 [CC0](https://creativecommons.org/publicdomain/zero/1.0/) 또는 퍼블릭 도메인 자료다. 원본 PNG를 그대로 보관하고, 표시 크기와 배치, 프레임 전환은 화면에서 처리한다. 음악은 포함하지 않는다.

| 폴더와 파일 | 작가 · 원본 팩 | 라이선스 원문 |
|---|---|---|
| cards | Kenney · [Playing Cards Pack](https://opengameart.org/content/playing-cards-pack) | [cards](licenses/cards.txt) |
| world의 back, tree, rock, shrooms, player, frog, opossum, eagle, gem | Luis Zuno (@ansimuz) · [Sunny Land](https://opengameart.org/content/sunny-land-2d-pixel-art-pack) | [sunny-land](licenses/sunny-land.txt) |
| world의 background, middleground, bee | Luis Zuno (@ansimuz) · [SunnyLand Forest](https://opengameart.org/content/sunnyland-forest) | [forest](licenses/forest.txt) |
| world의 tile | Kenney · [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon) | [dungeon](licenses/dungeon.txt) |
| world의 ground | Kenney · [Pixel Platformer](https://kenney.nl/assets/pixel-platformer) | [ground](licenses/ground.txt) |
| ui의 노란색과 파란색 버튼 | Kenney Vleugels, Lynn Evers · [Pixel UI Pack](https://opengameart.org/content/pixel-ui-pack-750-assets) | [pixel-ui](licenses/pixel-ui.txt) |
| ui의 조작 아이콘 | Kenney Vleugels · [Game Icons](https://opengameart.org/content/game-icons) | [icons](licenses/icons.txt) |

글꼴은 [우아한형제들 Jua](https://github.com/google/fonts/tree/main/ofl/jua) 원본을 사용한다. [SIL Open Font License 1.1](licenses/jua.txt)이 적용된다.

Tiny Dungeon과 Pixel Platformer는 [CC0 미러](https://github.com/bill2432/kenney-2d-mirror)에서 내려받고 ZIP에 동봉된 원 저작자와 라이선스를 확인했다.
