import type { CueKind } from './world-foley';
import type { WorldSoundProfile } from './world-protocol';

type Layer = readonly [
  material: 'air' | 'grain' | 'tone',
  frequency: number,
  pan: number,
  level: number,
  modulationHz?: number,
];
type ToolSound = CueKind | readonly [attack: CueKind, dragHz: number];

export interface AudioIdentity {
  readonly texture: string;
  readonly spectrum: string;
  readonly rhythm: string;
  readonly semantic: string;
  readonly recording: string;
  readonly procedural: string;
  readonly microscopicSonification?: true;
}

/**
 * Profile matrix for non-musical world identities.
 * Microscopic worlds use artistic sonification, not claims of measured acoustics.
 */
export const audioIdentityMatrix: Readonly<Record<WorldSoundProfile, AudioIdentity>> = {
  ecosystem: {
    texture: 'Air hiss with rough herbivore grain',
    spectrum: 'Low-mid body with bright grazing edge',
    rhythm: 'Uneven foraging swells around chase accents',
    semantic: 'Bloom/current/heat/cold/inspect map to scatter/leaf/airy/descend/select',
    recording: 'Open-air bed with optional brush accents after opt-in',
    procedural: 'Breath-like modulation and localized prey-catch style cues',
  },
  sky: {
    texture: 'Broad wind wash with fast flutter granules',
    spectrum: 'High airy shelf with mid-wing rasp',
    rhythm: 'Swarming wing pulses with intermittent thermal rises',
    semantic: 'Wind/thermal/calm map to flow/thermal/soften',
    recording: 'Open-air bed with wing-rush and wing-flutter variants',
    procedural: 'Swarm modulation and directional flock landmarks',
  },
  meadow: {
    texture: 'Dry grass rustle over warm air bloom',
    spectrum: 'Low stem friction plus soft upper sheen',
    rhythm: 'Pasture pressure breathes with perimeter alarms',
    semantic: 'Pasture/scent/breeze map to leaf/soften/leaf-drag',
    recording: 'Undergrowth bed with close brush fallback cues',
    procedural: 'Pulse-shaped contour with ring-defense landmarks',
  },
  forest: {
    texture: 'Filtered canopy air and bark dust',
    spectrum: 'Mid air body with high leaf crackle and low trunk hum',
    rhythm: 'Slow growth swells punctuated by branch impacts',
    semantic: 'Rain/sunlight/wildflowers map to rain/airy/scatter',
    recording: 'Undergrowth bed and brush accents after consent',
    procedural: 'Flutter motion with wood/leaf event layering',
  },
  abyss: {
    texture: 'Deep water pressure and soft particulate drift',
    spectrum: 'Sub-bass floor with muted mid shimmer',
    rhythm: 'Tidal breathing with delayed bubble bursts',
    semantic: 'Current/upwelling/light map to flow/bubble/shimmer',
    recording: 'Abyss bed with bubble/pebble/splash toolkit',
    procedural: 'Long-tide modulation and bloom shimmer cues',
  },
  twilight: {
    texture: 'Night air veil with crisp firefly flicker',
    spectrum: 'Thin high band over low dusk body',
    rhythm: 'Fast coupled flashes with occasional hush releases',
    semantic: 'Warmth/breeze/shade map to pulse/flow/soften',
    recording: 'Undergrowth bed with brush fallback if clips fail',
    procedural: 'Flutter motion and synchrony pulse landmarks',
  },
  reef: {
    texture: 'Reef wash with coral grain and fish nibble grit',
    spectrum: 'Mid water band with bright crest and low reef bloom',
    rhythm: 'Rolling tide punctuated by graze and bleach contrasts',
    semantic: 'Cool/nutrients/current map to descend/fizz/flow',
    recording: 'Shallows bed plus bubble/pebble/splash accents',
    procedural: 'Tidal modulation with reef and bleach contrast cues',
  },
  microbial: {
    texture: 'Microscopic fizz cloud with cellular grit',
    spectrum: 'Concentrated low-mid pulse and hiss fringe',
    rhythm: 'Dense swarm chatter with exchange bursts',
    semantic: 'Nutrients/oxygen/buffer map to dose/fizz/soften',
    recording: 'Abyss bed as artistic substrate under subtle clips',
    procedural: 'Swarm modulation and exchange/division landmarks',
    microscopicSonification: true,
  },
  neural: {
    texture: 'Electrostatic grain over soft resonant membrane',
    spectrum: 'High crackle crown with narrow low anchor',
    rhythm: 'Irregular spike trains and recovery lulls',
    semantic: 'Stimulus/nourish/quiet map to nerve-spike/airy/soften',
    recording: 'Open-air bed filtered to low warmth after opt-in',
    procedural: 'Fluttered modulation with circuit join/release cues',
    microscopicSonification: true,
  },
  tissue: {
    texture: 'Bilayer hum with diffuse growth mist',
    spectrum: 'Dual low tones and muted airy center',
    rhythm: 'Slow breathing envelopes and occasional commit pulses',
    semantic: 'Growth/inhibit/renew map to swell/descend/airy',
    recording: 'Abyss bed for soft body-bed fallback',
    procedural: 'Breath motion with fate-commit and apoptosis markers',
    microscopicSonification: true,
  },
  chromatic: {
    texture: 'Four-lane tonal weave with cell-grain spark',
    spectrum: 'Stacked low harmonics plus mid hiss ring',
    rhythm: 'Swarm drift with boundary-crossing flares',
    semantic: 'Nutrients/mix/haven map to fizz/flow/soften',
    recording: 'Shallows bed under procedural color-pop accents',
    procedural: 'Multi-voice swarm modulation and division cues',
    microscopicSonification: true,
  },
  islands: {
    texture: 'Open-air cross-current with split-island grains',
    spectrum: 'Wide stereo mids with shared low bridge tone',
    rhythm: 'Long tidal arcs with episodic passage changes',
    semantic: 'Bridge/isolate/rain map to passage-open/passage-close/rain',
    recording: 'Open-air bed with optional wing accents',
    procedural: 'Tidal motion and migration/passage landmarks',
  },
  vascular: {
    texture: 'Perfusion murmur and restrained vessel tone',
    spectrum: 'Low pressure tone with airy capillary layer',
    rhythm: 'Pulse-like surges and gradual rest decay',
    semantic: 'Demand/oxygen/rest map to swell/airy/soften',
    recording: 'Abyss bed used as soft perfusion floor',
    procedural: 'Tide modulation with blood-flow transit cues',
    microscopicSonification: true,
  },
  pollen: {
    texture: 'Meadow air sparkle and vibrating filament tone',
    spectrum: 'Bright upper veil over focused low tone',
    rhythm: 'Pollinator bursts with intermittent rainfall resets',
    semantic: 'Sunlight/rain map to airy/rain',
    recording: 'Undergrowth bed with brush and wing procedural overlays',
    procedural: 'Swarm modulation with cross-pollen landmarks',
  },
  pond: {
    texture: 'Still-water hush with soft call grain',
    spectrum: 'Rounded mids with restrained high ripples',
    rhythm: 'Alternating call windows and quiet gaps',
    semantic: 'Warmth/shade map to airy/soften',
    recording: 'Undergrowth bed with brush fallback cues',
    procedural: 'Breath motion with paired low/high call events',
  },
  estuary: {
    texture: 'Brackish current braid and silt granulation',
    spectrum: 'Broad low-mid flow with split channel highs',
    rhythm: 'Slow confluence swings and hatch punctuations',
    semantic: 'Current/shelter map to flow/soften-drag',
    recording: 'Shallows bed with bubble/pebble/splash option set',
    procedural: 'Tidal modulation with hybrid-hatch markers',
  },
  membrane: {
    texture: 'Viscous film wash and elastic membrane tone',
    spectrum: 'Muted mids with rounded low resonance',
    rhythm: 'Breathing drift interrupted by rupture/seal toggles',
    semantic: 'Swirl/pebble map to flow-drag/membrane-release',
    recording: 'Shallows bed with tactile pebble clip support',
    procedural: 'Breath motion with membrane seal/rupture cues',
    microscopicSonification: true,
  },
  osmotic: {
    texture: 'Two-chamber air wash and selective pore tone',
    spectrum: 'Binaural mid bands around a glassy center tone',
    rhythm: 'Rapid tracer ticks with pressure-settle tails',
    semantic: 'Stir/solute map to fiber-drag/dose',
    recording: 'Shallows bed plus splash/bubble clip palette',
    procedural: 'Flutter modulation with tracer and pore-crossing cues',
    microscopicSonification: true,
  },
  mitotic: {
    texture: 'Culture-bed breeze and mitotic spindle tone',
    spectrum: 'Soft mid air with bright phase clicks',
    rhythm: 'Cycle-aligned phase clusters and cytokinesis snaps',
    semantic: 'Focus/nutrients/shade map to select/fizz/soften',
    recording: 'Abyss bed under procedural phase accents',
    procedural: 'Pulse modulation with prophase-through-pinch events',
    microscopicSonification: true,
  },
  hyphal: {
    texture: 'Soil moisture hum and mycelial grain trails',
    spectrum: 'Low earthy layer with porous high filaments',
    rhythm: 'Branch-fusion landmarks over slow transport tide',
    semantic: 'Food/mist map to scatter/rain',
    recording: 'Undergrowth bed with brush support clips',
    procedural: 'Tidal modulation with branch, growth, and fusion cues',
    microscopicSonification: true,
  },
  rna: {
    texture: 'Glassy molecular rain and softly resonant nucleotide contacts',
    spectrum: 'Warm quiet substrate with focused high crystalline detail',
    rhythm: 'Local irregular incorporation ticks and copy-completion swells',
    semantic: 'Feed/warm/cool/flow map to dose/airy/soften/flow-drag',
    recording: 'Quiet filtered shallow-water substrate below simulated molecular cues',
    procedural: 'Fine spatial pairing contacts, mutational clicks and resonant separation',
    microscopicSonification: true,
  },
  termite: {
    texture: 'Dry soil grains and muted excavation rustle',
    spectrum: 'Low earthy resonance and fine granular detail',
    rhythm: 'Irregular digging and pellet deposition',
    semantic: 'Excavation rustle and pellet placement accents',
    recording: 'Quiet undergrowth substrate with brush accents',
    procedural: 'Dry granular textures and localized digging cues',
  },
  diatom: {
    texture: 'Fine glass-like suspended particles',
    spectrum: 'Soft high crystalline partials',
    rhythm: 'Slow drift and occasional division accents',
    semantic: 'Light and silica shimmer with division cues',
    recording: 'Filtered shallow water ambience',
    procedural: 'Delicate translucent granular tones',
  },
  genesis: {
    texture: 'Soft cellular membrane noise and gentle collective pulses',
    spectrum: 'Warm low pressure with distant wet granular resonance',
    rhythm: 'Local chemical fronts rise and decay in an irregular field',
    semantic: 'Nutrients/pulse/inhibitor/current map to dose/pulse/hush/flow',
    recording: 'Quiet filtered shallow-water substrate below live sonification',
    procedural: 'Excitation controls stereo pulse swells and movement controls granular flow',
    microscopicSonification: true,
  },
  flagellar: {
    texture: 'Motile grain churn and propulsion drone',
    spectrum: 'Dual high turbulence bands over low rotor tone',
    rhythm: 'Persistent swim flutter with mating bursts',
    semantic: 'Food/eddy map to bubble/flow-drag',
    recording: 'Shallows bed with bubble/pebble/splash reinforcement',
    procedural: 'Swarm modulation with propulsor-change landmarks',
    microscopicSonification: true,
  },
};

/**
 * Noise and resonant layers are synthesized locally, with optional amplitude modulation
 * for wingbeats, ripples and swimming strokes. Scene observations drive each layer.
 */
export const audioDesign = {
  ecosystem: {
    layers: [
      ['air', 790, 0, 0.05],
      ['grain', 1900, 0, 0.065, 2.1],
      ['grain', 265, 0, 0.072, 0.7],
    ],
    tools: {
      bloom: 'scatter',
      current: ['leaf', 540],
      heat: 'airy',
      cold: 'descend',
      inspect: 'select',
    },
  },
  sky: {
    layers: [
      ['air', 1600, 0, 0.062],
      ['grain', 875, 0, 0.145, 3.2],
    ],
    tools: { wind: ['flow', 840], thermal: ['thermal', 960], calm: 'soften' },
  },
  meadow: {
    layers: [
      ['air', 680, 0, 0.07],
      ['grain', 285, 0, 0.16, 2.35],
      ['grain', 1420, 0, 0.08, 1.1],
    ],
    tools: { pasture: 'leaf', scent: 'soften', breeze: ['leaf', 920] },
  },
  forest: {
    layers: [
      ['air', 950, 0, 0.1],
      ['grain', 2300, 0, 0.125, 1.8],
      ['tone', 164, 0, 0.014, 8],
    ],
    tools: { rain: 'rain', sunlight: 'airy', wildflowers: 'scatter' },
  },
  abyss: {
    layers: [
      ['air', 390, 0, 0.16, 0.16],
      ['tone', 220, 0, 0.025, 0.6],
      ['grain', 595, 0, 0.063, 2.2],
    ],
    tools: { current: ['flow', 305], upwelling: 'bubble', light: 'shimmer' },
  },
  twilight: {
    layers: [
      ['air', 850, 0, 0.035],
      ['grain', 2080, 0, 0.082, 5.4],
    ],
    tools: { warmth: 'pulse', breeze: ['flow', 910], shade: 'soften' },
  },
  reef: {
    layers: [
      ['air', 590, 0, 0.095, 0.3],
      ['grain', 1950, 0, 0.127, 5],
      ['grain', 680, 0, 0.069, 1.1],
    ],
    tools: { cool: 'descend', nutrients: 'fizz', current: ['flow', 450] },
  },
  microbial: {
    layers: [
      ['grain', 1050, 0, 0.115, 5.2],
      ['grain', 415, 0, 0.09, 1.65],
    ],
    tools: { nutrients: 'dose', oxygen: 'fizz', buffer: 'soften' },
  },
  neural: {
    layers: [
      ['grain', 2260, 0, 0.118, 7.5],
      ['tone', 203, 0, 0.022, 1.8],
    ],
    tools: { stimulus: 'nerve-spike', nourish: 'airy', quiet: 'soften' },
  },
  tissue: {
    layers: [
      ['tone', 144, -0.34, 0.025, 0.23],
      ['tone', 181, 0.34, 0.025, 0.31],
      ['air', 520, 0, 0.075],
    ],
    tools: { growth: 'swell', inhibit: 'descend', renew: 'airy' },
  },
  chromatic: {
    layers: [
      ['tone', 151, -0.58, 0.021, 0.32],
      ['tone', 201, -0.19, 0.021, 0.51],
      ['tone', 231, 0.19, 0.02, 0.27],
      ['tone', 288, 0.58, 0.017, 0.64],
      ['grain', 1350, 0, 0.088, 2.8],
    ],
    tools: { nutrients: 'fizz', mix: ['flow', 690], haven: 'soften' },
  },
  islands: {
    layers: [
      ['air', 770, 0, 0.12, 0.24],
      ['grain', 530, -0.64, 0.11, 0.51],
      ['grain', 1150, 0.64, 0.1, 0.41],
      ['tone', 159, 0, 0.025, 0.28],
    ],
    tools: { bridge: 'passage-open', isolate: 'passage-close', rain: 'rain' },
  },
  vascular: {
    layers: [
      ['air', 530, 0, 0.16],
      ['tone', 191, 0, 0.018],
    ],
    tools: { demand: 'swell', oxygen: 'airy', rest: 'soften' },
  },
  pollen: {
    layers: [
      ['air', 1050, 0, 0.042],
      ['tone', 193, 0, 0.026, 12],
      ['grain', 1900, 0, 0.05, 3.3],
    ],
    tools: { sunlight: 'airy', rain: 'rain' },
  },
  pond: {
    layers: [
      ['air', 680, 0, 0.06],
      ['grain', 1050, 0, 0.062, 0.67],
    ],
    tools: { warmth: 'airy', shade: 'soften' },
  },
  estuary: {
    layers: [
      ['air', 430, 0, 0.11, 0.16],
      ['grain', 575, -0.36, 0.1, 1.8],
      ['grain', 1170, 0.36, 0.09, 2.25],
      ['grain', 790, 0, 0.09, 2],
    ],
    tools: { current: ['flow', 360], shelter: ['soften', 530] },
  },
  membrane: {
    layers: [
      ['air', 635, 0, 0.14, 0.65],
      ['tone', 152, 0, 0.019, 0.9],
    ],
    tools: { swirl: ['flow', 440], pebble: 'membrane-release' },
  },
  osmotic: {
    layers: [
      ['air', 540, -0.65, 0.11],
      ['air', 710, 0.65, 0.11],
      ['tone', 306, 0, 0.015],
    ],
    tools: { stir: ['fiber', 780], solute: 'dose' },
  },
  mitotic: {
    layers: [
      ['air', 525, 0, 0.09],
      ['tone', 153, 0, 0.027, 0.36],
    ],
    tools: { focus: 'select', nutrients: 'fizz', shade: 'soften' },
  },
  hyphal: {
    layers: [
      ['air', 420, 0, 0.085],
      ['grain', 620, 0, 0.15, 0.62],
      ['grain', 1870, 0, 0.061, 2],
    ],
    tools: { food: 'scatter', mist: 'rain' },
  },
  rna: {
    layers: [
      ['air', 620, 0, 0.039, 0.19],
      ['tone', 208, -0.22, 0.045, 0.33],
      ['grain', 2470, 0.26, 0.083, 2.4],
    ],
    tools: { feed: 'dose', warm: 'airy', cool: 'soften', flow: ['flow', 615] },
  },
  termite: {
    layers: [
      ['air', 410, 0, 0.045],
      ['grain', 1480, -0.25, 0.09, 2.8],
      ['grain', 620, 0.25, 0.07, 0.8],
    ],
    tools: { mist: 'rain', warmth: 'airy', material: 'scatter', breeze: ['flow', 420] },
  },
  diatom: {
    layers: [
      ['air', 720, 0, 0.045],
      ['tone', 380, -0.3, 0.035, 0.4],
      ['grain', 2100, 0.3, 0.045, 1.2],
    ],
    tools: { light: 'shimmer', silica: 'tack', nutrient: 'bloom', current: 'flow' },
  },
  genesis: {
    layers: [
      ['air', 355, -0.15, 0.065, 0.21],
      ['grain', 785, 0.15, 0.11, 0.73],
      ['tone', 97, 0, 0.023, 0.37],
    ],
    tools: { nutrients: 'dose', signal: 'pulse', inhibit: 'hush', current: ['flow', 475] },
  },
  flagellar: {
    layers: [
      ['grain', 1600, -0.4, 0.12, 5],
      ['grain', 990, 0.4, 0.135, 8],
      ['tone', 124, 0, 0.034, 2.1],
    ],
    tools: { food: 'bubble', eddy: ['flow', 550] },
  },
} as const satisfies Record<
  WorldSoundProfile,
  { layers: readonly Layer[]; tools: Readonly<Record<string, ToolSound>> }
>;

export function toolSound(profile: WorldSoundProfile, tool: string): ToolSound | undefined {
  const tools: Readonly<Record<string, ToolSound>> = audioDesign[profile].tools;
  return Object.hasOwn(tools, tool) ? tools[tool] : undefined;
}
