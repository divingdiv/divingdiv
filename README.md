# Divyansh Goyal

I build scientific software in Julia. My work ranges from segmenting medical scans into 3D regions to making simulated particle collisions easier to study from Julia.

## Selected work

**Medical imaging.** I wrote a Julia algorithm that groups voxels into regions called supervoxels. The results can be inspected in MedEye3d.jl. [SupervoxelSegmentation](https://github.com/divingdiv/SupervoxelSegmentation)

**Machine learning.** I ported a medical imaging study to Flux.jl so I could compare capsule networks with convolutional baselines. The experiments let me vary how much training data each class gets and inspect which classes a model struggles to recognize. [MedCapsNet](https://github.com/divingdiv/MedCapsNet)

**Particle physics.** I contribute to the Julia bindings for HepMC3, a C++ library for working with simulated particle collision records. My contributions include exposing run information in Julia and fixing how the bindings load during automated testing. [HepMC3.jl](https://github.com/JuliaHEP/HepMC3.jl)

## Research interests

I’m interested in what a world model keeps in its latent space. Which details does it need to predict what happens next? That question draws me to symbolic reasoning and program synthesis, where a rule or a program gives me something I can inspect and test. I’m also curious about recursive self improvement and how to tell whether a system’s revisions actually improve its reasoning.
