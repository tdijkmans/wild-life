# Biology-inspired living worlds

These are **biology-inspired** emergent simulations, not calibrated field
models. They use the shared fixed-step `SimulationRunner`, deterministic
`SeededRandom` and a common `WorldExperienceComponent` for UI. The actual
models and drawings belong to their feature folders.

## Murmuration (`/murmuration`)

Each starling only reads its local neighborhood, using alignment, cohesion,
separation, bounded flight speed and environmental acceleration. A free-moving
raptor creates a repulsion signal; individual birds evade and regroup.
Birds age, reproduce with small inherited variations in their flight traits
and may be caught. A spatial grid limits neighbor queries.

- **Breeze:** drag to create a decaying directional air field.
- **Thermal:** add a localized rising/vortical current.
- **Stillness:** soften motion in a localized pocket.
- **Aquarium:** twilight sky, translucent atmospheric bands, flight trails,
  wing motion, starling silhouettes and a distinct raptor.
- **Laboratory:** number of starlings, nearby neighbors, locally dense groups,
  birth history and recent population/cohesion trends.

The model does not claim to reproduce empirical starling trajectories,
actual aerodynamics or predator capture rates.

## Defensive Herd (`/defensive-herd`)

Grazers forage at regrowing pasture sites. Calves prefer the group center
when threatened; adults independently steer toward a protective distance
from nearby calves, separate from neighbors and orient outward. There are
**no preassigned ring positions or sequenced formation animations**. The
collective result can resemble the defensive rings of musk oxen.

Predators pursue calves. Adults positioned along the physical approach
between predator and calf can prevent an attack, while weak or incomplete
coverage leaves openings. Calves mature and new calves may be born.

- **Pasture:** increase food available in a chosen area.
- **Scent:** create a temporary field that predators prefer to avoid.
- **Breeze:** apply a gentle directional influence to the herd.
- **Aquarium:** moonlit meadow, living pasture, grazing silhouettes,
  luminous calves, predators and an optional halo derived from actual
  defensive stress.
- **Laboratory:** adult/young counts, outward-facing ring coverage,
  predation losses and recent calf/ring trends.

This is a simplified collective-defense model, not a claim that any real
species forms a perfect or invulnerable ring.

## Canopy (`/canopy`)

The model grows real branching structures over time. Each branch follows
the growing endpoint of its parent; attached leaves expand, contribute to
tree energy and exhibit visible health and bite damage. Trees compete for
light as neighboring crowns overlap and consume water while growing.

Insects independently search local leaf positions using a spatial index;
feeding reduces leaf health, and heavily damaged leaves are lost. Water,
shade and insect activity influence future growth and regeneration.

- **Rain:** temporary localized moisture that improves tree water reserves.
- **Sunbeam:** localized light that improves leaf production.
- **Wildflowers:** insect-attracting habitat that changes local herbivore movement.
- **Aquarium:** sunlit, layered forest, actual growing branches and leaves,
  leaf-vein details, insect flight and water/illumination fields.
- **Laboratory:** total foliage, trees, insects, leaves eaten, and population trends.
- **Sound:** opt-in forest wind ambience and restrained rain, leaf growth and
  insect rustling cues tied to actual model events.

Tree physiology, branch architecture and insect feeding are simplified
biology-inspired dynamics, not calibrated forest-growth predictions.

## Abyssal Bloom (`/abyssal-bloom`)

Phytoplankton gain energy through **light and local nutrient concentration**,
move with currents, divide and eventually die. Zooplankton independently
seek and consume producers, obtain energy and reproduce. Nutrients move and
diffuse through a simulated water column. Grazing changes biomass and can
drive population cycles.

- **Current:** move water and resident organisms through a directional field.
- **Upwelling:** bring nutrients into a region of the water column.
- **Light:** increase localized photosynthetic production.
- **Aquarium:** deep ocean gradient, sunshafts, softly glowing phytoplankton,
  feeding zooplankton, biological shimmer and faint flow lines.
- **Laboratory:** producers, grazers, nutrient reserve, luminosity and trends.
- **Sound:** opt-in underwater wash and quiet bloom, bubble and shimmer events
  derived from nutrient injection, population growth and feeding.

The water column is a stylized plankton food web. Bioluminescence and
nutrient cycles are not scientifically calibrated.

## Synchrony (`/synchrony`)

Fireflies independently maintain internal flashing phases and frequencies.
They couple only to nearby insects through a Kuramoto-inspired local phase
rule, with finite speed and moving neighborhoods. Synchronization and
traveling flash clusters emerge from these interactions; **there is no
central clock or scripted global flash**. Inherited period/coupling
variation, natural turnover and soft environment fields change the dynamics.

- **Warmth:** accelerates local oscillator frequency.
- **Breeze:** moves insects and changes who interacts with whom.
- **Shade:** softens local coupling and phase speed.
- **Aquarium:** nocturnal wetland, luminous individual fireflies and
  actual phase-linked flashing clusters.
- **Laboratory:** number of fireflies, global order parameter, local
  phase agreement and active flashes.
- **Sound:** an opt-in twilight hush with occasional soft pulse and
  chorus accents based on actual environmental fields or synchronization.

It is a local-coupled-oscillator abstraction, not a calibrated biological
model of any particular flashing firefly species.

## Reef (`/reef`)

Coral colonies extend real branching structures using energy gained
through light-dependent photosymbiosis. Local warming causes bleaching
(symbiont loss) and energy decline, while cooler water supports recovery.
Algae compete for illuminated space near corals and actively feeding
grazers consume algae; both modify coral outcomes over time. Coral
recruitment and new grazers are possible under favorable conditions.

- **Cool water:** relieves localized coral heat stress.
- **Nutrients:** promotes algae; additional food can increase competition.
- **Current:** changes water flow and grazer movement.
- **Aquarium:** colorful, growing coral architecture, changing symbiotic
  coloration, algae fronds and individually swimming grazers.
- **Laboratory:** branch count, average symbiont retention, number of
  bleached colonies and grazing fish.
- **Sound:** opt-in filtered water ambience with restrained coral growth,
  grazing, current and heat-stress accents.

The model is not a validated forecast of coral growth, disease,
bleaching thresholds, fish trophic effects or climate resilience.

## Microbial Commons (`/microbial-commons`)

A spatial resource model represents **three metabolic strategies** on a
finite agar-like habitat. Producers consume nutrient and secrete a
diffusible metabolite; cross-feeders use that metabolite; competitors
consume common nutrients while secreting inhibitors. Cells grow and
colonize adjacent empty sites when local resources permit. Gradients,
chemical diffusion and inherited tolerance variation produce
contingent colony boundaries—not pre-drawn patterns.

- **Nutrients:** improve the local nutrient field.
- **Oxygen:** increase local oxygen availability.
- **Buffer:** reduce local inhibitor concentration.
- **Aquarium:** luminous microscopic colony fronts inside a glass Petri
  dish, visualizing biomass, metabolite and inhibitor distributions.
- **Laboratory:** live producer, cross-feeder and competitor counts,
  metabolic exchanges and occupied-habitat trends.
- **Sound:** opt-in microscopic, low-level wash with occasional subtle
  division, exchange and neutralization cues.

No specific organisms, pathogens, culturing recipes or empirically
calibrated kinetics are represented. This is an abstract computational
ecology model, not a biological laboratory protocol.

## Neuroplasticity (`/neuroplasticity`)

A spatial network of excitatory and inhibitory integrate-and-fire neurons has
refractory periods and decaying activity traces. Coactive neurons reinforce
weighted connections; neighboring active neurons can sprout new connections,
while weak connections are pruned. Stimulus raises local input, Nourish supports
plasticity and Quiet reduces activity. Curved links and firing glows expose the
actual network state. Sound marks activity and structural changes.

This is a Hebbian-inspired abstraction, not a model of cognition, therapy,
clinical neuroplasticity or a specific brain region.

## Morphogenesis (`/morphogenesis`)

Activator and inhibitor signals diffuse over a bounded grid with autonomous
sources. Progenitors integrate local exposure before committing to one of two differentiated
fates; daughters inherit their parent's fate. Energy, space and age regulate
cell division and turnover. Growth factor, Inhibitor and Renewal interventions
change local conditions. Membranes, nuclei and signal haze reveal tissue state;
quiet accents mark divisions and differentiation.

Signals and fate thresholds are dimensionless artistic abstractions, not
molecularly calibrated kinetics or a real developmental protocol.

## Chromatic Commons (`/chromatic-commons`)

Four heritable color populations have short-range repulsion and longer-range
pair affinities. Like colors attract; unlike colors can attract or repel,
and compatible close neighbors exchange energy. Crowding, basal resources,
aging and inherited affinity variation regulate reproduction. Nutrients,
Mixing current and Still haven change local growth and mixing. Colored bodies
and neighbor links reveal clusters without prescribing their boundaries.

These are abstract cells; color is a categorical inherited trait, not a
claim about real cell recognition. Exchanges count individual transfer steps.

## Island Evolution (`/island-evolution`)

Three islands begin with similar trait distributions but different habitat
optima. Fitness affects energy and reproduction, offspring inherit small
mutations, and finite habitat capacity and aging regulate populations.
Passage temporarily connects islands for migration; Isolation closes nearby
passages; Rain supports resources. Trait colors and population statistics
show local adaptation and divergence. Sound marks births and migration.

This is an asexual island-population model. Divergence measures differences in
mean trait; it does not establish reproductive isolation or prove speciation.

## Vascular Garden (`/vascular-garden`)

A source-to-sink vessel network supplies tissue through pressure-driven flow.
Hypoxic tissue emits a VEGF-like signal that guides new sprouts; nearby branches
can fuse into perfused loops. Flow changes vessel radius, and unused terminal
branches regress. Demand, Oxygen and Rest modify local tissue conditions.
Glowing vessels and moving particles show actual network geometry and flow;
growth and loop formation receive soft event accents.

Pressure relaxation, radius-dependent conductance and oxygen delivery are
simplified and dimensionless. This is not a clinical blood-flow prediction.

## Reproductive isolation worlds

**Pollen Paths** models two inherited distributions of flower shape. Visitor
contact usually deposits and picks up pollen on the same body surface for a
given shape. Rare differences in contact bridge the two forms. Sunlight
changes bloom timing and foraging, and rain changes seed establishment.
Aquarium traces indicate the donor and recipient of recent deliveries.

**Night Chorus** models inherited calling rhythms, listening preferences and
activity timing. Warmth and shade move local windows forward or back. Compare
mixed encounters against successful mixed pairings. Every drawn ripple follows
a model call and the optional soundscape distinguishes low and high call patterns.

**Silver Shoals** models two parent lineages whose tidal ranges overlap.
Current and eddy shelter change local encounters. Hybrid offspring grow, swim
and age normally, but never become parents. The Laboratory retains the most
recent hybrid's parent and offspring IDs.

All three use abstract forms, seeded dynamics, fixed steps and bounded
populations. Each uses the shared Aquarium stats levels and offers an
opt-in soundscape tied to model activity.

## Membrane Tide (`/membrane-tide`)

Short, open bilayer ribbons and loose patches move in a two-dimensional
fluid field. Aligned tips can bond, and flexible ribbons can seal around a
pocket of fluid when their tips meet. Swirls advect and strain nearby patches.
A pebble drops once per press and launches a pressure wave. A sufficiently
sharp difference in pressure across a bond can open a membrane. Detached
patches stay in the world and can rejoin. The Aquarium draws opposing
rows of lipid heads. Opt-in audio marks impacts, sealing and rupture.

This is a coarse-grained model of membrane closure, inspired by the balance
between [bending energy and exposed-edge cost](https://pmc.ncbi.nlm.nih.gov/articles/PMC5449011/).
The simulation represents vesicles and omits organelles and metabolism.

## Osmotic Glass (`/osmotic-glass`)

Three molecule types diffuse with seeded Brownian motion. Blue water and
gold tracer can cross. Violet solute is retained, and its concentration
in each chamber biases net water flux. The membrane displaces as water
redistributes, introducing an opposing pressure. Stir locally or add
retained solute on either side and compare the two chamber counts.

## Mitotic Bloom (`/mitotic-bloom`)

Cells progress through [the cell cycle](https://openstax.org/books/biology/pages/10-2-the-cell-cycle).
The renderer shows condensation, alignment, chromatid separation, nuclear
envelope re-formation, and the cleavage furrow. At cytokinesis, the model
creates two independently progressing cells with identical chromosome sets.
Focus can follow one daughter, and nutrient patches accelerate local cycles.
Cell outlines expand until they meet a neighboring membrane or the dish edge.
Local space limits entry into mitosis. Once the dish is nearly covered,
occasional apoptosis opens gaps that neighboring cells can fill.

## Hyphal Network (`/hyphal-network`)

A connected mycelium extends, branches, and fuses. Nutrient uptake supplies
the network, and growing tips draw through hyphae that conduct cytoplasm
through septal pores. Each segment's flow is computed from the pressure
difference between its ends. Tips extend gradually while established hyphae
thicken towards the base. Moving particles follow a smoothed form of the
calculated flux. Adding food increases nearby uptake, and mist raises local
conductance. The model is inspired by
[transport through contiguous fungal cytoplasm](https://pmc.ncbi.nlm.nih.gov/articles/PMC7244713/).

## Flagellar Drift (`/flagellar-drift`)

Whip, twin, and helix forms have distinct swimming speed, agility,
resistance to drift, and energy costs. Nearby well-fed adults can mate.
Offspring inherit a propulsor form and a blend of beat traits, with
occasional mutations. Food blooms and eddies modify local conditions
while the population and its trait frequencies evolve.

## Procedural sound and listening consent

Shared `WorldExperienceComponent` worlds may provide a `soundProfile`.
`WorldSoundscape` uses the browser Web Audio API to synthesize quiet,
original ambient textures and soft, reverberant event accents. Audio is
**muted by default** and no `AudioContext` is created until a deliberate
Sound button or keyboard (M) activation.

- Sound stays separate from simulation physics and never consumes the model PRNG.
- Semantic events are emitted in bounded queues; the presentation layer
  de-duplicates them by increasing IDs. The mixer briefly staggers distinct
  event sounds, while repeated events of the same kind share one accent.
- Pause and background visibility suspend audio; navigation and component
  destruction close the context. User can mute at any moment.
- Edited field recordings are bundled with the app and fetched only after opt-in. See [recording credits](../public/audio/field/credits.md).
- All twenty-one worlds use layered procedural event sounds, including bubbles,
  air sweeps, clicks, crackles and stylized animal calls. Accepted tools
  sound at the pointer and use their own rate limit, so a tool can respond
  while the world is already playing other events.
- Autonomous events use their horizontal location when available. Predator–Prey
  derives its accents from the existing simulation state and the latest
  feeding observation, with checksum-verified replay.

## Reproducibility and performance

All twenty shared models accept fixed integer seeds, run at 60 fixed time steps per
simulation second, reject invalid timing, bound entities/inputs and expose
deterministic simulation state for unit tests. Canvas rendering never changes
domain state. The shared visual shell reuses Aquarium fullscreen/escape,
pause, speed, seed restart, tool input, responsive layout and chart rendering.

The old Predator–Prey Evolution world retains its stronger versioned
JSON export, intervention logging and checksum-verified replay.
These twenty shared worlds currently provide **seeded resets and deterministic
model tests**, not imported/exported replay files. A future feature
could generalize experiment recording without weakening the existing
versioned format.

Test with `npm run test:ci`, `npm run test:e2e`, and the full
`docs/quality-gates.md` checklist. Consult the nearest `AGENTS.md`
before changing a world.

## Sound and volume

Each world feeds read-only observations into a mix of edited field recordings,
model-driven ambience, event cues and directional tool responses. A quiet tonal
layer supports softly filtered recordings and serves as the fallback. Accepted
flow, stir and breeze drags feed a continuous voice that fades after release.
World sound design lives in `world-audio-design.ts` and `world-foley.ts`.
For example, flock density opens the ambience in Murmuration, cytoplasmic
flux changes the tone and stereo spread in Hyphal Network, and tissue
coverage fills out the timbre in Mitotic Bloom. Divisions and apoptosis use
different accents. Predator catches and new lateral hyphae receive localized
accents. Related or routine events can be grouped during busy passages. The simulation clock, random seed, and replay are independent
of audio.

### Acoustic identity matrix (all 21 profiles)

Microscopic profiles are artistic sonification for legibility; they are not
claims of measured microscopic acoustics. Edited field recordings are local,
licensed assets with credits in `public/audio/field/credits.md`, and every cue
path keeps a procedural fallback when a recording is unavailable.

| Profile    | Texture                                         | Spectrum                                            | Rhythm                                               | Semantic cue mapping                                                | Recording / procedural choices                                                |
| ---------- | ----------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| ecosystem  | Air hiss with rough herbivore grain             | Low-mid body with bright grazing edge               | Uneven foraging swells around chase accents          | bloom/current/heat/cold/inspect -> scatter/leaf/airy/descend/select | Open-air bed after opt-in; breath-modulated procedural fallback               |
| sky        | Broad wind wash with fast flutter granules      | High airy shelf with mid-wing rasp                  | Swarming wing pulses with intermittent thermal rises | wind/thermal/calm -> flow/thermal/soften                            | Open-air bed with wing-rush/flutter clips; swarm procedural layer             |
| meadow     | Dry grass rustle over warm air bloom            | Low stem friction plus soft upper sheen             | Pasture pressure breathes with perimeter alarms      | pasture/scent/breeze -> leaf/soften/leaf-drag                       | Undergrowth bed and brush accents; pulse-shaped procedural body               |
| forest     | Filtered canopy air and bark dust               | Mid air body, high leaf crackle, low trunk hum      | Slow growth swells punctuated by branch impacts      | rain/sunlight/wildflowers -> rain/airy/scatter                      | Undergrowth bed and brush support; fluttered procedural wood/leaf cues        |
| abyss      | Deep water pressure and soft particulate drift  | Sub-bass floor with muted mid shimmer               | Tidal breathing with delayed bubble bursts           | current/upwelling/light -> flow/bubble/shimmer                      | Abyss bed with bubble/pebble/splash clips; long-tide procedural motion        |
| twilight   | Night air veil with crisp firefly flicker       | Thin high band over low dusk body                   | Fast coupled flashes with hush releases              | warmth/breeze/shade -> pulse/flow/soften                            | Undergrowth bed and procedural synchrony cues                                 |
| reef       | Reef wash with coral grain and fish nibble grit | Mid water band with bright crest and low reef bloom | Rolling tide with graze/bleach contrasts             | cool/nutrients/current -> descend/fizz/flow                         | Shallows bed plus water clips; tidal procedural reef cues                     |
| microbial* | Microscopic fizz cloud with cellular grit       | Concentrated low-mid pulse and hiss fringe          | Dense swarm chatter with exchange bursts             | nutrients/oxygen/buffer -> dose/fizz/soften                         | Abyss bed used as artistic substrate; swarm procedural exchange/division cues |
| neural*    | Electrostatic grain over soft resonant membrane | High crackle crown with narrow low anchor           | Irregular spike trains and recovery lulls            | stimulus/nourish/quiet -> nerve-spike/airy/soften                   | Filtered open-air bed; procedural circuit-join/release accents                |
| tissue*    | Bilayer hum with diffuse growth mist            | Dual low tones and muted airy center                | Slow breathing envelopes and commit pulses           | growth/inhibit/renew -> swell/descend/airy                          | Abyss bed floor; breath-shaped procedural fate/apoptosis markers              |
| chromatic* | Four-lane tonal weave with cell-grain spark     | Stacked low harmonics plus mid hiss ring            | Swarm drift with boundary-crossing flares            | nutrients/mix/haven -> fizz/flow/soften                             | Shallows bed under procedural color-pop divisions                             |
| islands    | Open-air cross-current with split-island grains | Wide stereo mids with shared low bridge tone        | Long tidal arcs with episodic passage changes        | bridge/isolate/rain -> passage-open/passage-close/rain              | Open-air bed with optional wing accents; tidal migration cues                 |
| vascular*  | Perfusion murmur and restrained vessel tone     | Low pressure tone with airy capillary layer         | Pulse-like surges and gradual rest decay             | demand/oxygen/rest -> swell/airy/soften                             | Abyss bed floor; procedural transit/perfusion accents                         |
| pollen     | Meadow air sparkle and vibrating filament tone  | Bright upper veil over focused low tone             | Pollinator bursts with rainfall resets               | sunlight/rain -> airy/rain                                          | Undergrowth bed with brush support; procedural cross-pollen accents           |
| pond       | Still-water hush with soft call grain           | Rounded mids with restrained high ripples           | Alternating call windows and quiet gaps              | warmth/shade -> airy/soften                                         | Undergrowth bed; procedural paired-call foreground                            |
| estuary    | Brackish current braid and silt granulation     | Broad low-mid flow with split channel highs         | Slow confluence swings with hatch punctuations       | current/shelter -> flow/soften-drag                                 | Shallows bed with water clips; tidal procedural hatch landmarks               |
| membrane*  | Viscous film wash and elastic membrane tone     | Muted mids with rounded low resonance               | Breathing drift interrupted by rupture/seal toggles  | swirl/pebble -> flow-drag/membrane-release                          | Shallows bed with tactile pebble clips and procedural membrane cues           |
| osmotic*   | Two-chamber air wash and selective pore tone    | Binaural mid bands around a glassy center tone      | Rapid tracer ticks with pressure-settle tails        | stir/solute -> fiber-drag/dose                                      | Shallows bed + splash/bubble assets with procedural tracer cues               |
| mitotic*   | Culture-bed breeze and mitotic spindle tone     | Soft mid air with bright phase clicks               | Cycle-aligned phase clusters and cytokinesis snaps   | focus/nutrients/shade -> select/fizz/soften                         | Abyss bed under procedural phase-by-phase cues                                |
| hyphal*    | Soil moisture hum and mycelial grain trails     | Low earthy layer with porous high filaments         | Branch-fusion landmarks over transport tide          | food/mist -> scatter/rain                                           | Undergrowth bed with brush support; procedural branch/growth/fusion cues      |
| flagellar* | Motile grain churn and propulsion drone         | Dual high turbulence bands over low rotor tone      | Persistent swim flutter with mating bursts           | food/eddy -> bubble/flow-drag                                       | Shallows bed with water clips; procedural propulsor-change landmarks          |

\* Microscopic profiles are artistic sonification.

Sound requires a deliberate opt-in on each world. The Mix panel shares settings
for master volume, ambience, and events across the home page, worlds, and Aquarium
during the current session. Mix levels reset to defaults on reload. Ambience starts
lower than event sounds, and briefly
recedes under individual cues. Slowly evolving resonances and filtered stereo
reflections add depth to the mix.

## Termite (`/termite`)

Workers excavate adjacent soil cells and carry one pellet at a time. Local trails,
moisture and load influence movement; supported surface cells receive deposits.
Air diffuses through open cells and saturated unsupported pellets may slump.
This is a stylized lattice model, not a validated species-specific simulation.

## Genesis — The Emergent Organism (`/genesis`)

A seeded agent/field experiment inspired by aggregative multicellularity. The
fixed population of 6,400 cells moves on a 1200 × 720 substrate. A 192 × 116
activator and recovery field uses stable bounded diffusion and nonlinear
excitation. Hungry agents increase local relay strength; a small seeded subset
can release spontaneous signals when recovered and hungry. The 20 Hz model
runs through the shared fixed-step runner; a four-second pre-equilibration is
part of every deterministic seeded start.

Cells sense chemical and nutrient gradients and the local cell density. Rising
chemical fronts attract hungry cells; delayed recovery gates this preference.
A longer-lived attractant trail is secreted locally by hungry agents and decays
through diffusion and loss, allowing movement to reinforce prior migration.
Contact cohesion and velocity alignment encourage shared motion, while growing
density creates repulsive pressure. Nutrient uptake reduces hunger and
adhesion. Connected dense patches and the largest estimated group are measured
using a flood fill; these observations are never movement targets. There are
no scripted collective shapes or group leaders.

The renderer reconstructs the continuous chemical field at native screen
resolution using WebGL2 and shades each independently tracked cell with a
translucent oriented membrane, nucleus and cytoplasmic texture. Cyan indicates
resting cells, warm gold indicates excitation, and fine contour bands expose
traveling fronts. A native-resolution Canvas fallback retains the live model
and cell bodies if WebGL2 is unavailable or loses context. Both presentation
paths leave the seeded model unchanged.

The four Laboratory tools are Nutrients, Chemical pulse, Inhibitor and Current.
The optional stereo soundscape follows chemical wave activity and cell motion
with bounded pulse cues and a quiet granular substrate; there is no musical
track. Genesis is a stylized dimensionless model, not a calibrated species
simulation. It does not simulate cell birth, mortality or the entire
developmental life cycle, and density-derived groups are estimates.

## Formicarium — The Underground Society (`/formicarium`)

Formicarium uses a fixed-step, seeded, two-colony social-insect population model.
Each colony starts with 130 independent workers, 27 brood and a small founder
nest. Workers change between excavation, nursing, foraging, defense and repair
according to local needs, individual thresholds and accessible food. Both colonies
share renewable surface resources and reinforced, decaying scent trails.

### Shared architecture and territorial competition

Chambers and passages have global, persistent IDs independent of colony
ownership. Excavators can connect nearby galleries, including those built by
their competitor. New connections take physical work and reject obvious
intersections with other passages. All ants route through those same open
connections, not separate founder trees. Alternative loops can restore access.

Territorial control evolves from local worker counts, defending workers,
incumbent advantage, available food and supply connectivity. Sustained local
pressure can change ownership; contested areas relay a decaying alarm through
open passages. Minor conflict mortality and retreat are possible. Defenders
compete for workers with nursing, food transport and repair, so occupation is
not an automatic reward for a large total population. Unattended, disconnected
or blocked territories can eventually become neutral and be reclaimed.

Food is stored in physical chambers. Ownership, traversal and connection to
the colony's nest determine which chamber stocks are available. Capturing a
stocked chamber changes access without cloning its contents. Brood requires
time and care; nurses can evacuate brood through usable passages. Queens move
along open routes to safer chambers when threatened; there is no respawn, and
loss of a queen stops further egg-laying.

### Structural dynamics

Every chamber and passage has a bounded structural condition. Hard maintenance
is the default: time, traffic and wet soil cause progressive narrowing; at very
low condition a gallery blocks and breaks routing. Work at the damaged structure
can reopen it, with hysteresis to prevent rapid block/unblock chatter. Compact
soil helps stabilize the galleries while slowing excavation. Isolated workers
can repair a blocked neighboring passage; no new passage is created simply by
changing ownership. A physically connected colony may excavate a replacement
shaft when its original entrance is inaccessible.

The cutaway renderer uses separately seeded mineral texture, recessed and
narrowing gallery walls, transparent food trails, articulated ant sprites,
actual food stocks and brood, and softly colored occupation and alarm traces.
Blocked galleries retain sediment-filled traces. The rendering is separate from
the model and does not consume its randomness. The laboratory reports worker,
brood, accessible-food, territory, collapse and reopening statistics.

**Tools:** Food patch enriches the surface; Moisten soil lowers local excavation
resistance but excess moisture worsens the walls; Compact soil increases
resistance while reducing structural wear. Audio is opt-in and spatially tied
to excavation, alerts, territorial transitions and collapse.

**Limitations:** dimensionless, accelerated, biology-inspired graph dynamics;
not a granular mechanics solver or a calibrated model of ant combat, genetics
or species demographics. Food distribution inside a supplied territory is
abstracted, and a queen fleeing uses existing safe connected chambers. No
colony's victory or extinction is scripted.
