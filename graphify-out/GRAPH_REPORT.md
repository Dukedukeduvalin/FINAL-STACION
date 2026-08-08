# Graph Report - .  (2026-08-08)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1001 nodes · 1916 edges · 67 communities (40 shown, 27 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 42 edges (avg confidence: 0.79)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `975ac865`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- pos.tsx
- createClient
- EstacionFinalAudioProcessor
- cn
- MasterView
- LoudnessAnalyzer
- ProducerProfile
- TruePeakLimiter
- usuarios/actions.ts
- compilerOptions
- EstacionFinalAudioProcessorEditor
- devDependencies
- SpectralAnalyzer
- MixAnalysisSnapshot
- MasteringChain
- ConfigView
- MainPanel
- MasteringCompressor
- StereoImager
- MainPanel.h
- ReportView
- TruePeakDetector
- NavigationPanel
- DestinoView
- MixAnalysisEngine
- AboutView
- HarmonicSaturator
- RouteView
- MixAnalysisEngine.cpp
- TrackArchitectLookAndFeel
- InspectionView
- PluginEditor.cpp
- SectionView
- PluginEditor.h
- SpectralAnalyzer.cpp
- dependencies
- app/layout.tsx
- updateSession
- drawButtonBackground
- MixAnalysisEngine.h
- date-fns
- @hookform/resolvers
- lucide-react
- next
- @radix-ui/react-avatar
- @radix-ui/react-checkbox
- @radix-ui/react-dialog
- @radix-ui/react-dropdown-menu
- @radix-ui/react-label
- @radix-ui/react-select
- @radix-ui/react-separator
- @radix-ui/react-slot
- @radix-ui/react-switch
- @radix-ui/react-tabs
- react
- react-dom
- react-hook-form
- server-only
- eslint.config.mjs
- next.config.ts
- sonner
- @supabase/ssr
- @supabase/supabase-js
- tailwind-merge
- tw-animate-css
- postcss.config.mjs

## God Nodes (most connected - your core abstractions)
1. `cn()` - 69 edges
2. `EstacionFinalAudioProcessor` - 45 edges
3. `createClient()` - 42 edges
4. `MasteringChain` - 39 edges
5. `MixAnalysisSnapshot` - 38 edges
6. `EstacionFinalAudioProcessorEditor` - 36 edges
7. `LoudnessAnalyzer` - 31 edges
8. `SpectralAnalyzer` - 31 edges
9. `TruePeakLimiter` - 30 edges
10. `MainPanel` - 29 edges

## Surprising Connections (you probably didn't know these)
- `ProducerProfile::ProducerProfile()` --calls--> `loadFromDisk`  [INFERRED]
  Source/Learning/ProducerProfile.cpp → Source/Learning/ProducerProfile.h
- `LoginForm()` --indirect_call--> `signInAction()`  [INFERRED]
  sistema-comercial/src/app/(auth)/login/login-form.tsx → sistema-comercial/src/app/(auth)/login/actions.ts
- `DashboardLayout()` --calls--> `requireProfile()`  [EXTRACTED]
  sistema-comercial/src/app/(dashboard)/layout.tsx → sistema-comercial/src/lib/session.ts
- `ResetPasswordDialog()` --indirect_call--> `restablecerPasswordAction()`  [INFERRED]
  sistema-comercial/src/app/(dashboard)/usuarios/reset-password-dialog.tsx → sistema-comercial/src/app/(dashboard)/usuarios/actions.ts
- `MixAnalysisEngine` --references--> `LoudnessAnalyzer`  [EXTRACTED]
  Source/Analysis/MixAnalysisEngine.h → Source/DSP/LoudnessAnalyzer.h

## Import Cycles
- None detected.

## Communities (67 total, 27 thin omitted)

### Community 0 - "pos.tsx"
Cohesion: 0.06
Nodes (79): initialState, LoginForm(), EstadoMovimiento, registrarMovimientoManualAction(), schema, guardarCategoriaAction(), Categoria, CategoriaFormDialog() (+71 more)

### Community 1 - "createClient"
Cohesion: 0.11
Nodes (51): EstadoLogin, schema, signInAction(), signOutAction(), DashboardPage(), CategoriasPage(), InventarioTabs(), TABS (+43 more)

### Community 2 - "EstacionFinalAudioProcessor"
Cohesion: 0.05
Nodes (37): AudioProcessorValueTreeState, BusesLayout, MemoryBlock, MidiBuffer, ParameterLayout, set, AudioBuffer, AudioProcessor (+29 more)

### Community 3 - "cn"
Cohesion: 0.08
Nodes (34): DashboardLayout(), Sidebar(), iniciales(), Topbar(), Avatar(), AvatarFallback(), AvatarImage(), CardAction() (+26 more)

### Community 4 - "MasterView"
Cohesion: 0.06
Nodes (37): Coefficients, Filter, ProcessorDuplicator, Rectangle, Colour, Graphics, String, array (+29 more)

### Community 5 - "LoudnessAnalyzer"
Cohesion: 0.07
Nodes (27): KWeightingFilter, ProcessSpec, AudioBuffer, atomic, vector, LoudnessAnalyzer, blockLoudnessHistory, channelFilters (+19 more)

### Community 6 - "ProducerProfile"
Cohesion: 0.11
Nodes (31): CriticalSection, File, map, CategoryStats, FindingCategory, String, CategoryStats, FindingCategory (+23 more)

### Community 7 - "TruePeakLimiter"
Cohesion: 0.07
Nodes (28): deque, AudioBuffer, atomic, AudioBuffer, deque, int64, Oversampling, unique_ptr (+20 more)

### Community 8 - "usuarios/actions.ts"
Cohesion: 0.11
Nodes (21): cambiarEstadoCategoriaAction(), EstadoCategoria, schema, ToggleEstadoButton(), cambiarEstadoSucursalAction(), EstadoSucursal, schema, ToggleEstadoButton() (+13 more)

### Community 9 - "compilerOptions"
Cohesion: 0.07
Nodes (28): dom, dom.iterable, esnext, **/*.mts, .next/dev/types/**/*.ts, next-env.d.ts, .next/types/**/*.ts, node_modules (+20 more)

### Community 10 - "EstacionFinalAudioProcessorEditor"
Cohesion: 0.07
Nodes (28): ComboBox, EstacionFinalAudioProcessorEditor, analizarButton, cadenaEstadoLabel, compararButton, currentSemaphore, destinoLabel, destinoSelector (+20 more)

### Community 11 - "devDependencies"
Cohesion: 0.08
Nodes (25): eslint, eslint-config-next, devDependencies, eslint, eslint-config-next, tailwindcss, @tailwindcss/postcss, @types/node (+17 more)

### Community 12 - "SpectralAnalyzer"
Cohesion: 0.08
Nodes (24): FFT, NumBands, array, atomic, Band, SpinLock, SpectralAnalyzer, bandHighHz (+16 more)

### Community 13 - "MixAnalysisSnapshot"
Cohesion: 0.08
Nodes (25): FindingCategory, FindingSeverity, SemaphoreState, String, MixAnalysisSnapshot, destinoActivo, destinoLimiteTruePeakDb, destinoObjetivoLUFS (+17 more)

### Community 14 - "MasteringChain"
Cohesion: 0.09
Nodes (18): AudioBuffer, AudioBuffer, LinearSmoothedValue, MasteringChain, compressor, dryBuffer, eq, imager (+10 more)

### Community 15 - "ConfigView"
Cohesion: 0.09
Nodes (21): ButtonAttachment, Slider, SliderAttachment, ConfigView, bypassAttachment, bypassToggle, ConfigView::ConfigView(), headerLabel (+13 more)

### Community 16 - "MainPanel"
Cohesion: 0.11
Nodes (21): EstacionFinalAudioProcessor, Graphics, array, Component, MainPanel, aboutView, analysisView, configView (+13 more)

### Community 17 - "MasteringCompressor"
Cohesion: 0.13
Nodes (16): Compressor, AudioBuffer, atomic, MasteringCompressor, compressor, computeBlockRmsDb, currentGainReductionDb, currentRatio (+8 more)

### Community 18 - "StereoImager"
Cohesion: 0.13
Nodes (18): LinkwitzRileyFilter, AudioBuffer, atomic, LinearSmoothedValue, StereoImager, correlationEstimate, crossoverHz, highPassL (+10 more)

### Community 19 - "MainPanel.h"
Cohesion: 0.13
Nodes (16): EstacionFinalAudioProcessor, AnalysisView, categoryLabel, findingsList, headerLabel, paint, refresh, resized (+8 more)

### Community 20 - "ReportView"
Cohesion: 0.13
Nodes (17): EstacionFinalAudioProcessor, Graphics, String, EstacionFinalAudioProcessor, Label, String, TextButton, TextEditor (+9 more)

### Community 21 - "TruePeakDetector"
Cohesion: 0.12
Nodes (13): AudioBuffer, atomic, Oversampling, unique_ptr, TruePeakDetector, lastBlockTruePeakDb, numChannels, oversampler (+5 more)

### Community 22 - "NavigationPanel"
Cohesion: 0.17
Nodes (14): function, OwnedArray, Graphics, Component, TextButton, NavigationPanel, buttons, NavigationPanel::NavigationPanel() (+6 more)

### Community 23 - "DestinoView"
Cohesion: 0.17
Nodes (11): DestinoRow, Graphics, DestinoView, activo, currentIntegratedLUFS, destinos, paint, refresh (+3 more)

### Community 24 - "MixAnalysisEngine"
Cohesion: 0.13
Nodes (14): DestinoTarget, AudioBuffer, int64, SpinLock, MixAnalysisEngine, currentTarget, loudness, processBlock (+6 more)

### Community 25 - "AboutView"
Cohesion: 0.15
Nodes (10): AboutView, bodyText, paint, resized, sloganLabel, titleLabel, Graphics, Label (+2 more)

### Community 26 - "HarmonicSaturator"
Cohesion: 0.19
Nodes (13): AudioBuffer, LinearSmoothedValue, Oversampling, unique_ptr, HarmonicSaturator, driveSmoothed, maxDrive, oversampler (+5 more)

### Community 27 - "RouteView"
Cohesion: 0.19
Nodes (9): Graphics, array, String, RouteView, paint, refresh, resized, wagons (+1 more)

### Community 28 - "MixAnalysisEngine.cpp"
Cohesion: 0.29
Nodes (11): SemaphoreState, String, vector, buildExplanation, computeOverallSemaphore, evaluateLoudness, evaluateSpectralBalance, evaluateTruePeak (+3 more)

### Community 29 - "TrackArchitectLookAndFeel"
Cohesion: 0.18
Nodes (11): LookAndFeel_V4, Colour, TrackArchitectLookAndFeel, acero, ambar, azulInformacion, blanco, grisGrafito (+3 more)

### Community 30 - "InspectionView"
Cohesion: 0.24
Nodes (7): Graphics, String, InspectionView, lastSnapshot, paint, refresh, resized

### Community 31 - "PluginEditor.cpp"
Cohesion: 0.24
Nodes (10): Colour, EstacionFinalAudioProcessor, Graphics, SemaphoreState, EstacionFinalAudioProcessorEditor::EstacionFinalAudioProcessorEditor(), paint, resized, semaphoreColour (+2 more)

### Community 32 - "SectionView"
Cohesion: 0.24
Nodes (5): vector, Component, SectionView, getSectionTitle, refresh

### Community 33 - "PluginEditor.h"
Cohesion: 0.25
Nodes (5): Font, Label, TextButton, getLabelFont, getTextButtonFont

### Community 34 - "SpectralAnalyzer.cpp"
Cohesion: 0.29
Nodes (7): AudioBuffer, Band, getPeakFrequencyInBand, performFFTAndUpdateBands, prepare, processBlock, reset

### Community 35 - "dependencies"
Cohesion: 0.29
Nodes (7): class-variance-authority, clsx, dependencies, class-variance-authority, clsx, zod, zod

### Community 36 - "app/layout.tsx"
Cohesion: 0.33
Nodes (4): geistMono, geistSans, metadata, Toaster()

### Community 37 - "updateSession"
Cohesion: 0.53
Nodes (4): PUBLIC_PATHS, updateSession(), config, proxy()

### Community 38 - "drawButtonBackground"
Cohesion: 0.50
Nodes (4): Button, Colour, Graphics, drawButtonBackground

## Knowledge Gaps
- **316 isolated node(s):** `loudness`, `truePeak`, `spectral`, `sampleRate`, `samplesProcessed` (+311 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **27 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `MasteringChain` connect `MasteringChain` to `SectionView`, `EstacionFinalAudioProcessor`, `MasterView`, `TruePeakLimiter`, `ConfigView`, `MainPanel`, `MasteringCompressor`, `StereoImager`, `MainPanel.h`, `ReportView`, `DestinoView`, `AboutView`, `HarmonicSaturator`, `RouteView`, `InspectionView`?**
  _High betweenness centrality (0.130) - this node is a cross-community bridge._
- **Why does `EstacionFinalAudioProcessor` connect `EstacionFinalAudioProcessor` to `MixAnalysisEngine`, `MixAnalysisSnapshot`, `ProducerProfile`, `MasteringChain`?**
  _High betweenness centrality (0.127) - this node is a cross-community bridge._
- **Why does `MixAnalysisEngine` connect `MixAnalysisEngine` to `EstacionFinalAudioProcessor`, `LoudnessAnalyzer`, `MixAnalysisEngine.h`, `SpectralAnalyzer`, `TruePeakDetector`, `MixAnalysisEngine.cpp`?**
  _High betweenness centrality (0.106) - this node is a cross-community bridge._
- **What connects `loudness`, `truePeak`, `spectral` to the rest of the system?**
  _316 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `pos.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05695644507141598 - nodes in this community are weakly interconnected._
- **Should `createClient` be split into smaller, more focused modules?**
  _Cohesion score 0.10503018108651911 - nodes in this community are weakly interconnected._
- **Should `EstacionFinalAudioProcessor` be split into smaller, more focused modules?**
  _Cohesion score 0.050072568940493466 - nodes in this community are weakly interconnected._