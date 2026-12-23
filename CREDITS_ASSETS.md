# Free assets used in Gluggable Chad

Every outside asset in the game, one row per pack. Only CC0 (public domain) so far: no credit is required, but we give it anyway.
The original downloads are kept outside the repo in `~/Games/chad-asset-packs/` (`dl/` = the zips as downloaded, `x/` = only the model and picture files taken out of them).
Nothing from a pack is ever run: only .glb models, .png pictures and licence text are taken out.

| Pack | Where from | Author | Licence | Used for (in `models/things/k/`) |
|---|---|---|---|---|
| Nature Kit 2.1 | https://kenney.nl/assets/nature-kit | Kenney | CC0 | trees, pines, palms, rocks, cacti, bushes, flowers (pick-up `tree`, `flower`; street scenery pine, palm, maple, cactus, boulders) |
| Car Kit | https://kenney.nl/assets/car-kit | Kenney | CC0 | `car` (10 looks), `policecar`, `firetruck`, `foodtruck` (`k/car/`) |
| Food Kit | https://kenney.nl/assets/food-kit | Kenney | CC0 | apple, taco, croissant, pizza, hot dog, pineapple, coconut, pancakes, sushi, onigiri, baguette, can, dumpling, gelato (`k/food/`) |
| Mini Characters 2.0 | https://kenney.nl/assets/mini-characters | Kenney | CC0 | `person` (13 different people, posed by `tools/pose_people.py`, in `k/people/`) |
| Space Kit | https://kenney.nl/assets/space-kit | Kenney | CC0 | space rock, rover, astronaut, little alien |
| City Kit Commercial | https://kenney.nl/assets/city-kit-commercial | Kenney | CC0 | ordinary street blocks, shops and skyscrapers, in 3 colour schemes (`k/city/`) |
| City Kit Suburban | https://kenney.nl/assets/city-kit-suburban | Kenney | CC0 | street houses, in 4 colour schemes (`k/sub/`) |
| Farm Animals (Animated) | https://quaternius.itch.io/lowpoly-animated-animals | Quaternius | CC0 | zebra, sheep, llama, pig, horse, pug (converted OBJ → .glb, `k/q/`) |
| Fish Pack (Animated) | https://quaternius.itch.io/lowpoly-animated-fish | Quaternius | CC0 | tropical fish, dolphin, shark, manta ray, whale (converted OBJ → .glb, `k/q/`) |
| Stylized Nature MegaKit (free Standard version) | https://quaternius.com/packs/stylizednaturemegakit.html | Quaternius | CC0 | roadside trees, pines, twisted trees, and the grass, flower, fern, bush, clover and mushroom cover along the verges (glTF → .glb with 512 px WebP textures, `k/qn/`) |
| Grass004, Ground054, Ground080, Asphalt033, Concrete049, Rock064, Snow015, Lava004 | https://ambientcg.com | ambientCG (Lennart Demes) | CC0 | planet ground textures, shrunk to 512 px and turned grey in game (`models/tex/`) |
| Clankers (eleven animated robot cats) | made for this game | Godly Games, from the owner's designs, built in Blender by `tools/make_clanker.py` | original work | the Clankers in the Garden, one mesh per type in `models/clanker/clanker.glb` |
| Helicopter, airliner, blimp, hot-air balloon, UFO, traffic cone, fire hydrant, trash can, mailbox, bench, lamp post | made for this game | Godly Games, built in Blender by `tools/make_things.py` | original work | things in the levels (`models/things/own/`) |


Downloaded, not used yet (all CC0): Kenney Furniture Kit, Holiday Kit, Toy Car Kit;
Quaternius Stylized Nature MegaKit, Downtown City MegaKit, Cars, Modular Street, Farm Buildings, Spaceships, Dinosaurs, Textured Trees (https://quaternius.itch.io).

When an asset goes in, add its row here in the same change.
| Ten landmarks (clock tower, Statue of Liberty, Colosseum, Tower Bridge, step pyramid, triumph arch, Stonehenge, Mount Fuji, Empire State, pagoda) | made for this game | Godly Games, from the owner's reference pictures, built box-first in Blender by `tools/make_things.py` | original work | `models/things/own/` |
| Nine more landmarks (Eiffel-style iron tower, Sphinx, Great Pyramid, red bridge, arch bridge, shrine gate, Taj Mahal, windmill, lighthouse) and nine vehicles (tram, tank, bullet train, subway car, double-decker, cable car, cargo ship, speedboat, limo) | made for this game | Godly Games, box-built in Blender by `tools/make_things.py` from reference pictures generated in Gemini in the owner's style (`art/gemini-refs/`) | original work | `models/things/own/` |
| Nine more landmarks (opera house, needle tower, TV tower, stepped glass skyscraper, angel column, hilltop statue, great wall, Greek temple, castle) | made for this game | Godly Games, box-built in Blender by `tools/make_things.py` from a Gemini reference picture in the owner's style (`art/gemini-refs/landmarks-3.png`) | original work | `models/things/own/` |
| Fifty-six second-wave landmarks, one for every city, planet and smaller sight (CN Tower, N Seoul Tower, Tokyo-style red tower, Diamond Head, Olympus Mons, Maat Mons, Everest, Andes, Mount Kenya, Grouse Mountain, the Moon Rock, Grand Canyon, Niagara and Victoria Falls, Brandenburg-style gate, Machu Picchu, Petra, Angkor, Bayon, Sagrada, Hagia Sophia, Saint Basil's, the Moscow tower, nesting doll, marble statue, coral reef, observatory, welcome sign, totem pole, T. rex, police HQ, the Giant Kaiju, round bank tower, glass drum hotel, pink opera house, old city walls, Los Angeles City Hall, Temple of Heaven, Gyeongbokgung, Brooklyn Bridge, radio mast, four crystals, ringed planet, Great Red Spot, Star Ring, stadium, two big wheels, cruise ship, tall ship, Poolbeg Lighthouse) | made for this game | Godly Games, box-built in Blender by `tools/make_things.py` + `tools/lm_models.py` | original work | `models/things/own/` |
| Garden song "garden_chill" | made for this game | Godly Games, written as code and rendered by `tools/make_garden_song.py` (no samples, no outside audio) | original work | `music/garden_chill.m4a` |
