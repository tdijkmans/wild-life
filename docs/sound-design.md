# Sound design and validation

Audio is a presentation of the existing worlds. It never advances a simulation,
changes biological rules or consumes a model's seeded random stream.

## Material and space

All `audioDesign` layers are rendered: low-pass air, band-pass grain and tonal
resonance. Optional amplitude modulation gives each world its movement rhythm.
`WorldAudioScene.layers` controls their level and position, so flock cohesion,
local activity and other observations remain audible. Four existing field beds
supply environmental texture; synthetic layers remain available offline.

Tool presses use their designated foley family rather than a common two-tone
cue. Drag tools continuously shape filtered noise according to the tool, pointer
position and movement. Examples include rain droplets, leaf fibers, scattered
nutrients, water bubbles and rising air. Herd calf calls and hoof contacts use
separate vocal and wooden textures. Microscopic processes retain consistent
abstract signatures for division, transport, fusion and rupture.

Each profile retains its own room size, with shorter tails and quieter reflections
than before. Tactile effects send little signal to the room, while calls and water
movement can be more diffuse. Events and interactions have separate dry and wet
routes, so muting either channel also mutes its reverberation.

Short recordings are RMS-trimmed to 0.08 with a 0.6 peak ceiling and a maximum 4x
boost before their quiet mix gain. They supplement, rather than replace, the
procedural event, sharing its relative pitch and profile variation. This preserves
the event's signature when loading succeeds late or fails. No new external assets
or licenses are required; existing credits remain in `public/audio/field/credits.md`.

## Timing, mix and lifecycle

- Four independent controls: master, ambience, world events and interactions.
  Existing preferences remain valid; interactions default to 82% when unset.
- Sound activation never persists. Context creation and downloads require opt-in.
- Event deadlines use audio time: 120 ms for close impacts, 200 ms for structural
  changes and 400 ms for other details. Expired cues are discarded. Repeats merge
  without extending the original deadline, retaining the strongest position.
- Close events can follow at 50 ms, structural changes at 80 ms and routine detail
  at 300 ms. Per-kind cooldowns still prevent repetitive chatter at 2x/4x speed.
- The queue holds at most 12 kinds and playback at most eight active accents.
  Pointer feedback can replace the oldest accent when the budget is full.
- Pause, explicit mute, restart and teardown clear pending and active accents.
  Continuous gestures fade out. Contexts suspend for pause/hidden tabs and close
  on mute/navigation. The master compressor remains as peak protection.

## Verification

Unit coverage checks short event deadlines, repeat coalescing, priorities,
cooldown reset, recording trim bounds and independent persisted preferences.
Chromium tests cover opt-in, real output levels, independent channels, material
sources for tools, fallback noise layers, recorded loop loading, pause/resume,
context closure and bounded sampled output peaks.

A headphone/phone listening pass is still needed for subjective balance, realism
and fatigue. Automated source and waveform checks do not establish perceptual
quality. In particular, listen to Murmuration stereo movement, Night Chorus
call/response, Canopy rain versus sunlight, Membrane Tide impacts, and a dense
microscopic world at 4x speed.
