var ki=Object.defineProperty;var en=a=>{throw TypeError(a)};var Si=(a,e,t)=>e in a?ki(a,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):a[e]=t;var K=(a,e,t)=>Si(a,typeof e!="symbol"?e+"":e,t),Ai=(a,e,t)=>e.has(a)||en("Cannot "+t);var tn=(a,e,t)=>e.has(a)?en("Cannot add the same private member more than once"):e instanceof WeakSet?e.add(a):e.set(a,t);var At=(a,e,t)=>(Ai(a,e,"access private method"),t);import{bQ as I}from"./bench-BMiC0ZvU.js";import{p as Ti}from"./references-CE5qu_Cc.js";const Mi=`---
id: baseline
title: Baseline
aliases: stereo baseline, baselines
summary: The distance between two camera centres; a wider baseline gives a stronger triangulation angle and more reliable depth.
---
The **baseline** is the straight line between two camera centres — how far the
camera moved between the two photos. It is also one leg of the triangle used in
[triangulation](help:triangulation), and its length controls how well-conditioned
that triangle is.

The quantity that actually matters is the **triangulation angle** (or parallax):
the angle at which the two viewing rays meet at the scene point. It grows with
baseline and shrinks with distance to the scene, roughly
$\\theta \\approx b / Z$ for baseline $b$ and depth $Z$. Depth precision degrades
as $1/\\theta$, so a pair with a narrow angle turns a one-pixel keypoint error
into a large depth error, and at zero parallax — two photos from the same spot —
depth is not observable at all.

![Two triangulations of one point: cameras far apart give sharply crossing rays and a small uncertainty ellipse; cameras close together give near-parallel rays and an ellipse stretched along the viewing direction.](assets/baseline-parallax.svg)

That makes baseline a two-sided trade-off, and it is why an image pair can be
unusable in either direction:

- **Too short** — plenty of matches (the views look almost identical) but rays
  that are nearly parallel. Triangulation is ill-conditioned, and the pair is a
  poor choice to initialise a reconstruction from.
- **Too long** — a strong angle, but the two views no longer look alike: the
  surface is foreshortened differently, occlusions differ, and matching finds
  too few [keypoints](help:keypoint) in common.

WebSfM uses this on both ends of the pipeline. Picking the initial pair
deliberately favours wide parallax alongside a high inlier count, because the
whole reconstruction inherits that pair's conditioning. In dense matching the
same trade-off returns as source-view selection, and fused points are rejected
outright when the widest angle among their agreeing views is too narrow — the
gate that removes sky, which is "seen" by every camera at effectively zero
parallax.
`,_i=`---
id: coarse-to-fine
title: Coarse-to-fine matching
aliases: coarse to fine, coarse-to-fine
summary: Find roughly where two images overlap at low resolution first, then match only there at full detail, so neither pass has to do the other's job.
---
**Coarse-to-fine** matching splits one hard search into two easy ones. A
low-resolution look at both images finds roughly how they line up: offset,
rotation and scale, as one [homography](help:homography). Matching then
repeats at full detail inside small windows that the coarse result predicts.

Each pass removes the other's weakness. Over a large area, full-resolution
matching is slow and finds many look-alike features. A coarse look is fast and
sees the large-scale layout, but cannot place a point to better than one of its
own large pixels. Once the coarse alignment is known, a fine match only has to
be accepted if it lands near where that alignment predicts. That gate throws
out most false matches before any fitting starts.

Find GCPs uses it to align a project orthophoto with a georeferenced reference.
It may first search sub-windows of a large reference to find a small block. The
fine pass then reads both rasters at the same ground resolution, tile by tile,
and fits each tile on its own. Relief and the slight doming of an uncontrolled
model bend the relationship between the two rasters, and one plane over the
whole block cannot follow that bending.
`,zi=`---
id: cycle-consistency
title: Cycle Consistency
aliases: cycle consistency filter, rotation cycle, rotation-cycle filter, loop consistency
summary: A check that relative rotations around any loop of three images compose back to the identity. WebSfM once used it to catch false pairs that pass geometric verification; it was removed because it dropped mostly true pairs.
---
**Cycle consistency** exploits a fact about closed loops: if you compose the
relative orientations around a cycle of cameras and return to where you started,
the total rotation must be the identity. Walk from image $i$ to $j$ to $k$ and
back to $i$, and the product of the three relative rotations
$R_{ik}^{-1}\\,R_{jk}\\,R_{ij}$ should be a no-op. When it is not, one of the three
pairwise estimates is wrong.

This matters because [geometric verification](help:ransac) is not proof. A
[fundamental-matrix](help:fundamental-matrix) fit on a **repetitive** scene — a
brick façade, a row of identical windows — can find a large, self-consistent set
of inliers that describes a plausible but *false* camera motion. Every count- and
ratio-based gate passes; the pair looks healthy in isolation. Only when its
relative rotation is checked against the rest of the [match graph](help:match-graph)
does the contradiction show up.

![Two triangles of cameras i, j, k joined by relative rotations R_ij, R_jk and R_ik. Left, composing them around the loop returns to i's own heading: a check mark. Right, the composed rotation comes back turned away from it, a residual turn, and the wrong pair's edge is drawn red.](assets/cycle-consistency.svg)

The test is only as good as the pairwise rotations it composes, and that is the
catch. Each one comes from decomposing a pair's essential matrix, which needs a
correct [focal length](help:focal-length) and enough non-planar structure. When
either is missing, a **true** pair carries a wrong rotation and fails its
triangles. In practice such a filter removes mostly true pairs, so WebSfM doesn't
use one: false pairs are stopped later, by the
[PnP](help:pnp) registration gates, the track filter and the robust
[bundle adjustment](help:bundle-adjustment).
`,Ei=`---
id: epipolar-geometry
title: Epipolar Geometry
summary: The projective geometry between two views — a point in one image constrains its match in the other to lie on a line.
refs: hartley2004
aliases: epipolar geometry, epipolar constraint, epipolar line
---

Epipolar geometry is the intrinsic geometry of two views of the same scene. Once
the relative pose is fixed, a point $x$ in the left image cannot match *anywhere*
in the right image — its correspondence must lie on a single **epipolar line**.
That is exactly the constraint SfM uses to verify feature matches and reject
outliers: a candidate match whose partner sits far from the predicted line is an
outlier, which is how [RANSAC](help:ransac) separates true matches from false
ones during pair verification.

![Two cameras C and C' viewing a scene point X, with image points x and x', the baseline, epipoles e and e', and the epipolar line in the right image.](assets/epipolar-geometry.svg)

The key players:

- **Baseline** — the line joining the two camera centres $C$ and $C'$.
- **Epipoles** $e, e'$ — where the baseline pierces each image plane; every
  epipolar line in an image passes through its epipole.
- **Epipolar line** — for a point $x$, its match lies on $l' = F x$ in the other
  image, where $F$ is the fundamental matrix (the uncalibrated cousin of the
  essential matrix).

Reducing the correspondence search from 2D to a 1D line is what makes robust
matching tractable; the residual distance from a point to its epipolar line is a
close relative of [reprojection error](help:reprojection-error).
`,Di=`---
id: essential-matrix
title: Essential Matrix
summary: A 3×3 matrix encoding the relative rotation and translation between two calibrated views — the algebraic core of epipolar geometry.
refs: nister2004, stewenius2006
aliases: essential matrix, E matrix
---

The essential matrix $E$ relates corresponding points in two **calibrated**
views. For a 3D point seen as normalized image coordinates $x$ and $x'$ (rays in
each camera frame), the epipolar constraint is

$$x'^{\\top} E \\, x = 0.$$

It factors into the relative pose between the cameras:

$$E = [t]_\\times R,$$

where $R$ is the relative rotation, $t$ the translation, and $[t]_\\times$ the
skew-symmetric matrix such that $[t]_\\times v = t \\times v$. Because scale is
unobservable from images alone, $t$ is only known up to a scalar, so $E$ has
five degrees of freedom (three rotation, two translation direction).

When the intrinsics $K$ are unknown you work with the fundamental matrix
$F = K'^{-\\top} E K^{-1}$ instead — the uncalibrated analogue used during
[epipolar geometry](help:epipolar-geometry) verification. Decomposing $E$ (via
SVD) yields four candidate poses; the correct one is the single solution that
triangulates points *in front of* both cameras (the [cheirality](help:cheirality)
check), which is why a good spread of [reprojection error](help:reprojection-error)
inliers matters for a stable recovery.
`,Ci=`---
id: fundamental-matrix
title: Fundamental Matrix
aliases: F matrix, fundamental matrices
summary: The 3×3 matrix encoding the epipolar geometry between two uncalibrated images; maps a point in one image to its epipolar line in the other.
refs: hartley1997, hartley2004
---
The **fundamental matrix** $F$ is the algebraic form of
[epipolar geometry](help:epipolar-geometry) for two **uncalibrated** views. For
corresponding pixels $x$ and $x'$ it satisfies

$$x'^{\\top} F \\, x = 0,$$

which says exactly that $x'$ lies on the line $l' = F x$ — the epipolar line
induced in the second image by the point $x$ in the first. $F$ is 3×3, rank 2
(both epipoles are its null vectors), and defined only up to scale, leaving
**seven degrees of freedom**.

Unlike its calibrated cousin the [essential matrix](help:essential-matrix), $F$
needs no knowledge of [camera intrinsics](help:camera-intrinsics) — it absorbs
them, $F = K'^{-\\top} E K^{-1}$. That is precisely why WebSfM verifies matches
with $F$ rather than $E$: pair verification runs before intrinsics are known to
be trustworthy, and before any self-calibration has happened.

![Top: the ray from camera 1 through pixel x, with three possible points X1, X2, X3 at different depths, each seen by camera 2. Below: image 1 with x, and image 2 where the three points fall on one line, the epipolar line l' = F x; a match on the line is kept, an outlier off it, with its distance to the line drawn, is dropped.](assets/fundamental-matrix.svg)

**Match verification** is its main job here. Given the putative matches of an
image pair, [RANSAC](help:ransac) samples 8 correspondences at a time, fits $F$,
and counts inliers by the distance from each point to its predicted epipolar
line. Matches far from the line are geometrically impossible for *any* rigid
camera motion, and are dropped.

Two failure modes deserve care, because both produce a confident-looking $F$
from bad data:

- **Degenerate scenes.** If the matched points all lie on one plane (or all
  cameras share a centre), a [homography](help:homography) explains them and $F$
  becomes underdetermined — the extra freedom fits noise. WebSfM measures this by
  fitting an H alongside the F and comparing inlier counts, but treats the result
  as a *seed-quality label only*, never as an accept/reject gate.
- **Repetitive structure.** A regular façade or a rippled snow surface can hand
  RANSAC a large, self-consistent set of wrong matches. A count or ratio gate
  cannot see this, so acceptance also requires that the inliers be spatially
  spread out, and, later, that the pair's implied relative rotation be consistent
  around cycles of the [match graph](help:match-graph).
`,Ri=`---
id: graph-cut
title: Graph Cut
aliases: graph cuts, graph-cut, min cut, minimum cut, min-cut, alpha-expansion, alpha expansion
summary: Choosing a label for every pixel at once by cutting a graph at its cheapest point, so that each pixel's own preference and the cost of disagreeing with its neighbours are traded off together.
refs: boykov2001, boykov2004
---
Many image problems ask for one **label** per pixel: which photo colours this part of
an [orthophoto](help:orthophoto), which side of an object a pixel is on. Each pixel
has its own preference (a cost per label), and neighbouring pixels should usually
agree, with a cost wherever they do not. Choosing pixel by pixel ignores the second
part; a **graph cut** finds the labelling with the lowest total cost.

For two labels the problem is a network: one node per pixel, joined to its four
neighbours by edges that cost what a disagreement there would cost, and to two
terminals, one per label, by edges that cost the pixel's preference. Splitting the
network in two so that each terminal keeps its side is a **cut**, and the cost of the
cheapest cut, the **minimum cut**, equals the maximum flow that can pass from one
terminal to the other (Ford and Fulkerson). WebSfM computes it with the
Boykov–Kolmogorov algorithm, which is fast on image grids.

![A 4 × 4 grid of pixel nodes between two terminals, A above and B below. Grey edges join neighbours, thicker where disagreeing costs more; gold and blue edges join each pixel to the terminals by its preference. A red staircase line, the minimum cut, follows the weakest grey edges and splits the pixels into an A group and a B group.](assets/graph-cut.svg)

With more than two labels, **alpha-expansion** (Boykov, Veksler and Zabih, 2001)
repeats two-label cuts: for each label in turn, one cut decides which pixels switch to
it and which keep the label they have. Each accepted move lowers the total cost, and a
few rounds over all labels reach a labelling close to the best one.

For orthophoto [seamlines](help:seamline) the labels are the photos. A pixel prefers
the photo that looks most straight down on it, and a seam between two photos costs
their colour difference there, so the cheapest labelling puts the seams where the
photos agree: along open ground, around buildings and trees. See
[Build Orthophoto](guide:orthophoto).
`,$i=`---
id: homography
title: Homography
aliases: homographies, H matrix, planar homography
summary: A 3×3 projective map between two images that holds when the scene is planar or the camera only rotated — and a warning sign when it explains a pair too well.
refs: hartley2004
---
A **homography** $H$ is a 3×3 projective transformation mapping every point of
one image directly to a point in another: $x' \\sim H x$. Unlike the
[fundamental matrix](help:fundamental-matrix), which constrains a match to a
*line*, a homography predicts the match's exact position — a much stronger claim,
valid only in two situations:

- The observed scene is **planar** (a flat field, a façade, distant terrain that
  is effectively flat at the working scale).
- The camera **only rotated** about its own centre, with no translation.

Both cases share a defining property: **there is no parallax**, and therefore no
depth information. This is what makes the homography useful as a *diagnostic* in
Structure from Motion.

![Left, a flat scene: the ray from camera 1 meets the ground at one point, which lands at one exact spot in image 2, x' = H x. Right, a scene with a tower: the point may lie anywhere along the ray, and its possible positions fall along a line in image 2. Below, one camera centre with two image planes turned about it: zero baseline, the same rays in both images.](assets/homography-vs-fundamental.svg)

When a pair's matches are explained just as well by an $H$ as by an $F$, the pair
is **degenerate**: it has no usable [baseline](help:baseline), so the essential
matrix decomposition is unstable and [triangulation](help:triangulation) from it
is meaningless. WebSfM fits both models and records the ratio of their inlier
counts.

**It records it as a label, never as a gate.** A high H/F ratio marks a pair as a
poor candidate to *initialise* the reconstruction from, and that is all it does —
rejecting such pairs outright would sever perfectly good matches over flat
terrain, which for polar and desert surveys means most of the block. The
distinction matters enough that pairs falling below the hard acceptance floor
skip the H fit entirely: they are rejected on their own merits, and their
meaningless H/F ratio is never read.
`,Ii=`---
id: icp
title: ICP (Iterative Closest Point)
aliases: ICP, iterative closest point, point-to-plane, point-to-plane ICP, point-to-point ICP
summary: Refines the alignment of one point cloud onto another by pairing each point with its nearest neighbour, solving for the transform that brings the pairs together, and repeating.
refs: besl1992, chen1992
---
**Iterative Closest Point** aligns two overlapping scans of the same scene without
knowing which point corresponds to which. It guesses: pair every point of the
moving cloud with the nearest point of the reference, solve for the rotation and
shift that best bring those pairs together, apply it, and pair again. Each round
the pairs get better, and the clouds slide into place.

That "nearest" is also its limit. ICP is a **refinement**, not a search: it moves
towards whichever fit is closest to where the clouds start. Two clouds metres apart,
or turned by a large angle, pair the wrong points and settle on a wrong answer that
looks just as converged. A rough alignment has to come first: picked point pairs, a
manual transform, or [georeferencing](help:georeferencing) both clouds.

**Point-to-point or point-to-plane.** The classic form minimises the distance
between paired points. But two scans sample a surface at different spots, so even
perfectly aligned clouds leave a residual of about one point spacing, and the solve
keeps tugging the cloud along the surface. **Point-to-plane** measures each pair's
distance along the reference's [surface normal](help:surface-normal) instead:
sliding along a flat wall costs nothing, only moving off it does. It needs
far fewer iterations than point-to-point, often a few where point-to-point needs
dozens (on a noisy dense cloud, a few tens against a hundred or more), but it needs
normals on the reference.

![A reference surface sampled in blue and an offset, differently sampled moving cloud in gold. Left, point-to-point pairs pull along the surface; right, point-to-plane residuals measured along the reference's normals. Below, the moving cloud at the start and after one, two and three point-to-plane iterations, settling onto the reference.](assets/icp-point-to-plane.svg)

In WebSfM (**Tools ▸ Point Cloud ▸ Align to reference**) each iteration takes a
fixed random sample of the moving cloud (50,000 points by default) and pairs every
sample point with its exact nearest neighbour in the reference. Pairs farther apart
than the **search radius** are ignored (auto: ten point spacings, so it must exceed
the current misalignment), and of the rest only the closest 90 % are used, so an
area that changed between the clouds, or appears in only one of them, does not drag
the fit. Against a mesh reference each sample point is paired with the exact closest
point on the mesh surface and that triangle's normal, so the result does not depend on
how far apart the vertices are. A reference cloud without normals gets one at each
point it is matched to, from that point's 16 nearest neighbours, once: a few thousand
normals per iteration instead of one per reference point.
**Also fit scale** adds a scale factor, for clouds from different instruments or
reconstructions. The solve stops when the sample no longer moves, or after 100
iterations; the log reports the RMS distance, the rotation and the shift, and the
aligned copy is added as a new cloud. See
[Point Cloud Tools](guide:point-cloud-tools).
`,Pi=`---
id: image-retrieval
title: Image Retrieval
aliases: image retrieval, VLAD, similar images, visual similarity
summary: Finding which photos look alike from their features alone, before matching any pair, so a large unordered set is matched only where photos probably overlap.
refs: jegou2010, arandjelovic2013, malkov2020
---
**Image retrieval** ranks a set of photos by how alike they look, the way a search engine
finds similar pictures. WebSfM uses it to choose the pairs to match (Match Features ▸
Pairing ▸ **Similar images**) when there are too many photos to match every pair and no
camera positions to [preselect](help:preselection) by.

Each photo's [keypoint](help:keypoint) descriptors are summarised in one fixed-length
vector, **VLAD** (vector of locally aggregated descriptors). A small vocabulary of 64
"visual words" is learned from descriptors sampled across the project's own photos; every
descriptor is assigned to its nearest word, and the differences between descriptors and
their words are summed per word. Each word's share is normalised to the same length, so a
facade full of identical windows does not outvote everything else in the photo. Two photos
whose vectors point the same way probably show the same place.

Each photo is then paired with its most similar photos, and with a few more that spread
over the scene: in a dense block the most similar photos are all from the photo's own
strip, so further down the ranking a photo is skipped when it looks more like one already
taken than like the photo itself. That leaves one or two photos of each neighbouring strip,
which tie the strips together. Retrieval only proposes pairs:
every pair is still matched and checked with [RANSAC](help:ransac), so a wrong guess costs
time, never accuracy. What it can miss is a pair that overlaps but looks different, such
as two views of a building from very different angles; more similar images per photo
widen the net.

Unlike Sequential pairing, retrieval finds a second pass over the same place: the photos
of both laps look alike, whatever their capture order.
`,Bi=`---
id: keyframe-selection
title: Keyframe Selection
aliases: keyframe selection, keyframes, video frame selection
summary: Choosing which frames of a video to reconstruct from — spaced by how far the view moves, sharp, and few enough to stay practical.
---
A video has 25–60 frames a second, far more than a reconstruction needs or can
afford: neighbouring frames are almost identical, so matching them adds cost but no
geometry, and their tiny [baseline](help:baseline) triangulates poorly. **Keyframe
selection** keeps a subset that still overlaps enough to link up, while dropping the
redundant and the blurry frames.

**Spacing by motion, not by time.** A fixed interval extracts duplicates while the
camera pauses and leaves gaps when it turns quickly. WebSfM instead estimates how
far the view has moved: each scanned frame is reduced to a small grey image and
compared with an earlier reference frame in a 3×3 grid of blocks, and each block's
shift is found by trying offsets and keeping the one with the smallest difference
(coarse to fine, over a small image pyramid). The median block shift, as a fraction
of the frame width, is the travel since the reference. A pan moves every block; a
roll or a move towards the scene moves the outer ones. This is a cheap stand-in for
optical flow: it needs no features and runs in a few milliseconds per frame.

The reference frame moves on only after the view has travelled a few percent of
the frame, so slow drift still adds up and a still camera's noise does not. A frame
that no longer resembles its reference (a cut, or motion too fast to follow) counts
as a full frame of travel.

**Choosing frames.** With a target overlap of 80 %, a new frame is due after every
fifth of a frame width of travel. Each keyframe is the sharpest frame between half a
step and a full step after the previous one, so the overlap never falls below the
target while blur can be dodged. [Sharpness](help:image-sharpness) is compared with
the median of the nearby moments, not with a fixed number, because a dim or
low-texture stretch of video is soft throughout.

**Why overlap matters.** Each point of the scene should appear in several frames:
two views give a point, more views give a well-measured one and keep a long sequence
from breaking into pieces. Sequential matching
([pair preselection](help:preselection) by capture order) then matches each keyframe
with the next few, which fits frames chosen this way.

In WebSfM this is the **Automatic** mode of **Import ▸ Video**; see
[Import Video](guide:video-import).
`,qi=`---
id: lowe-ratio-test
title: Lowe Ratio Test
aliases: ratio test, ratio threshold, nearest-neighbour ratio, cross-check, mutual nearest neighbour
summary: Accept a descriptor match only if the best candidate is clearly better than the second best — a distinctiveness test, not a similarity test.
refs: lowe2004
---
The **Lowe ratio test** is the standard filter applied to descriptor matching. For
a [keypoint](help:keypoint) in image A, find the two nearest
[descriptors](help:descriptor) in image B and compare their distances:

$$\\frac{d_1}{d_2} < \\tau \\quad \\Rightarrow \\quad \\text{accept}$$

The insight is that **absolute distance is a bad criterion and relative distance
is a good one**. A small $d_1$ only means the patches look alike; plenty of
image patches look alike. What matters is whether the best candidate is
*distinctively* better than its nearest rival. If the second-best match is nearly
as close, the feature is ambiguous — one window in a row of identical windows,
one ripple in a snowfield — and picking the closer of two indistinguishable
options is a coin flip.

![Two cases in descriptor space: a distinctive query whose nearest neighbour is far closer than the second (d1/d2 = 0.24, accepted, the image patches showing one matching corner), and a query on a repetitive façade with two neighbours almost equally close (0.95, rejected, all three patches alike).](assets/lowe-ratio.svg)

The threshold $\\tau$ is the main quality/quantity dial in matching:

- **Lower (≈0.6–0.7)** — strict. Fewer matches, but a much higher proportion
  correct. The direction to move on repetitive structure, or when a
  reconstruction is contaminated by false pairs.
- **Higher (≈0.8–0.9)** — permissive. More matches on low-texture surfaces, at
  the cost of letting ambiguous ones through for [RANSAC](help:ransac) to sort
  out. WebSfM defaults to 0.8 (COLMAP's value), relying on geometric
  verification to remove the extras; go higher when the
  [match graph](help:match-graph) is too sparse to connect.

A complementary filter is **cross-check** (mutual nearest neighbour): keep a
match only if A's best candidate in B also has A's keypoint as *its* best
candidate back. It is cheap, catches a different class of error than the ratio
test — the many-to-one collapse where a dozen features in A all claim the same
feature in B — and the two are usually enabled together.

Neither test knows any geometry. Both are appearance-only prefilters whose job is
to hand a manageable, mostly-correct set of candidates to the geometric
verification stage, where the [fundamental matrix](help:fundamental-matrix) has
the final say.
`,Oi=`---
id: magsac
title: MAGSAC++
aliases: MAGSAC, sigma-consensus
summary: A RANSAC variant that does not trust one inlier threshold: it scores a model by a loss averaged over every noise level up to a maximum, and polishes it by weighted least squares.
refs: barath2020
---
**MAGSAC++** (Barath et al., 2020) is a robust estimator in the
[RANSAC](help:ransac) family. It draws the same random minimal samples, but judges
and refines the models differently.

Plain RANSAC counts the matches that lie within a fixed tolerance of a model. Every
match inside the tolerance counts the same, whether it sits 0.1 px or 1.9 px from
its [epipolar line](help:epipolar-geometry), so two quite different models can score
alike, and the result depends on the threshold. MAGSAC++ treats the noise level as
unknown, anywhere between zero and a maximum, and averages over all of them. The
result is a smooth loss: a match close to the model costs almost nothing, the cost
rises with its distance, and every match beyond the maximum costs the same as any
other outlier. The model with the lowest total loss wins.

Each new best model is then polished by **σ-consensus++**: it is refitted by
weighted least squares, with weights that are high for matches close to the model and
fade to zero at the maximum, and the refit is repeated while the loss improves.
No hard boundary decides which matches shape the fit.

In WebSfM the threshold you set is the maximum. The matches kept for a pair are
still those within it of the final model, so inlier counts mean the same with
either estimator.
`,Li=`---
id: matching-density
title: Matching Density
aliases: match density, fast matching, full matching, tiled matching
summary: How many correspondences a matcher tries to find per image pair — a trade of speed against the number of tie points, most visible in the "Fast" vs "Full" choice on the learned matcher.
---
**Matching density** is the number of correspondences a matcher attempts to
recover between two images, relative to how many [keypoints](help:keypoint) each
image holds. A denser match returns more [tie points](help:tie-point) — more
evidence for [bundle adjustment](help:bundle-adjustment) and a fuller
[point cloud](help:point-cloud) — but costs proportionally more time and memory.

The trade-off is sharpest on the learned matcher (LightGlue). Its attention
mechanism is $O(N^2)$ in the keypoint count $N$, so it cannot simply be handed
every keypoint of a high-resolution image. WebSfM exposes the trade as two modes:

- **Fast** caps each image at a fixed keypoint budget (a few thousand) and runs
  one matching pass. It keeps the keypoints with the highest detector score, so
  the strongest features survive — enough to register most datasets quickly.
- **Full (tiled)** matches coarsely first, then splits each image into a grid of
  tiles and matches the tiles within the attention budget, recovering
  correspondences the flat cap would have thrown away. It is slower but denser,
  and it is what recovers fine structure on large scans where a few thousand
  keypoints spread across the whole frame leave gaps.

![The same image pair matched twice. Fast: a few match lines on the strongest corners of the overlap. Full (tiled): many more lines over the whole overlap, with the tile grid the extra matches came from drawn faintly over both images.](assets/matching-density.svg)

Density is not free quality. Every extra correspondence is another chance for a
wrong match, so matching always feeds [geometric verification](help:ransac) — a
[fundamental-matrix](help:fundamental-matrix) fit that keeps only the
correspondences consistent with a single camera motion. A denser raw match with
the same verification simply lands more *verified* pairs; it does not lower the
bar for what counts as a match. The right density is therefore a resource
decision — how much time to spend for how many tie points — not a correctness
one.
`,Fi=`---
id: pnp
title: PnP (Resection)
aliases: PnP, perspective-n-point, resection, P3P, space resection
summary: Solving one camera's pose from known 3D points and where they appear in its image — how each new photo is added to a reconstruction.
refs: persson2018
---
**Perspective-n-Point (PnP)** — *space resection* in photogrammetry — answers:
given a set of 3D points whose positions are already known, and the pixels they
appear at in one image, where was that camera? It is the workhorse of
incremental Structure from Motion: once a few images are reconstructed, every
subsequent image is added by resecting it against the existing
[tie points](help:tie-point).

Three points suffice in principle. **P3P** solves the minimal case in closed
form, returning up to four candidate [poses](help:camera-pose) that a fourth
point disambiguates. Wrapping P3P in [RANSAC](help:ransac) — WebSfM uses MSAC,
which scores inliers by how well they fit rather than counting them — makes it
robust to the wrong 3D–2D pairs that inevitably come out of matching. The
winning pose is then polished by Gauss–Newton against all its inliers.

![Five known tie points above a new image; the rays from them through their pixels on the image plane meet at one camera centre, fixing the camera's position and orientation. An inset shows the dual, triangulation: two known cameras whose rays meet at one unknown point.](assets/pnp-resection.svg)

PnP is the exact dual of [triangulation](help:triangulation): triangulation has
known cameras and solves for a point, resection has known points and solves for a
camera. Alternating the two is what "incremental" means.

**Acceptance is deliberately two-gated in WebSfM.** A candidate pose must clear
an inlier-*ratio* test at the loose RANSAC threshold, and then, after the
nonlinear polish, a second ratio test at a much tighter reprojection threshold.
A pose that only survives the loose gate is not rejected — it is *deferred* to a
later pass, on the reasoning that the same image will resect more confidently
once its surroundings are better reconstructed. Registering it early would bake a
sloppy pose into the model and drag [bundle adjustment](help:bundle-adjustment)
along with it.

Which image to try next is itself a decision: candidates are ranked by how many
well-triangulated points they see and how spread out those points are across the
frame, since correspondences clustered in one corner determine a pose far more
weakly than the same number spread across the whole image.
`,ji=`---
id: preselection
title: Pair Preselection
aliases: preselection, pair preselection, preselect, pair selection
summary: Choosing which image pairs to match before matching them, so an N-image set costs far less than comparing every pair — using camera positions, ground footprints, capture order or image similarity.
---
Matching every image against every other is $O(N^2)$ pairs, and most of those
pairs share no view at all — two photos from opposite ends of a survey have
nothing to match. **Preselection** is the step that decides *which* pairs are
worth matching before paying to match them, turning a quadratic cost into
something close to linear on large sets.

WebSfM preselects four ways, in decreasing order of how much prior knowledge
each needs:

- **By camera position.** When [camera poses](help:camera-pose) or EXIF GPS are
  available, keep only each image's $k$ nearest neighbours by camera centre. A
  short [baseline](help:baseline) is a necessary (not sufficient) condition for
  overlap, so this prunes almost all the non-overlapping pairs for free.
- **By ground footprint.** With poses *and* a ground height or terrain model,
  project each image's [footprint](help:image-footprint) onto the ground and keep pairs whose footprints overlap by more than a
  threshold — a tighter test than distance alone, since it accounts for where each
  camera is actually looking.
- **By capture order.** With no poses at all, a set whose filenames form a
  sequence (a flight strip, video frames) can match each image only to the next
  few in order, optionally closing the loop back to the start. This is the
  no-metadata fallback, and the starting choice for frames imported from a video
  (see [keyframe selection](help:keyframe-selection)).
- **By appearance.** With neither positions nor an order, **Similar images** pairs each
  image with the images that look most like it ([image retrieval](help:image-retrieval)),
  from the features already detected.

![The pair matrix of 16 images, every cell one pair: most cells faded, a band of blue cells beside the diagonal for each image's next three in capture order, and a few gold cells far from it for loop closures; 47 of 120 pairs are matched.](assets/preselection.svg)

When matching stays **exhaustive**, a cheaper *subset gate* does the pruning instead: it matches a
small, spatially-uniform sample of each pair's [keypoints](help:keypoint) first
and skips the full match when too few survive. That keeps exhaustive *coverage*
(a loop closure anywhere in the [match graph](help:match-graph) is still found) at
a fraction of the per-pair cost. Preselection and the subset gate are therefore
complementary: the first avoids starting hopeless pairs when priors exist, the
second bails out of them quickly when they don't.
`,Ni=`---
id: ransac
title: RANSAC
aliases: random sample consensus, MSAC, PROSAC
summary: A robust algorithm that fits a geometric model to data full of outliers by finding the model the most points agree with.
refs: fischler1981, chum2005
---
**RANSAC** (Random Sample Consensus) is a robust estimation algorithm used
throughout WebSfM to fit a clean geometric model to data that is contaminated
with outliers.

Feature matching is never perfect — repetitive texture or similar-looking
patches cause some [Keypoints](help:keypoint) to be paired incorrectly. RANSAC
copes by working iteratively:

1. Pick a small random subset of the matches — just enough to define a model.
2. Fit a geometric model to that subset (for example the fundamental matrix
   relating two views, or a camera pose).
3. Count how many of the *other* matches agree with the model within a pixel
   tolerance — these are the **inliers**.
4. Repeat many times and keep the model with the most inliers.

![A scatter with a linear trend and outliers above it: the least-squares line is dragged toward the outliers, the RANSAC line follows the inliers inside its threshold band, and the two-point sample it was built from is circled.](assets/ransac.svg)

Matches that disagree with the winning model are discarded as outliers, so a
handful of bad correspondences can't skew the reconstruction. WebSfM applies
this idea in two places: verifying pairwise matches via the fundamental matrix
during [Epipolar Geometry](help:epipolar-geometry) checking, and estimating each
camera's pose during registration (using MSAC, a variant that scores inliers by
how well they fit rather than a hard in/out count). Pair verification draws its
subsets uniformly from all the matches. (Drawing the best matches first, PROSAC, finds a pair
whose good matches are a small minority sooner, but on close-range scenes it settled on worse
models and cost cameras, so it is off.) It can use
[MAGSAC++](help:magsac) instead, which also drops the single hard threshold when it
scores and refines a model.
`,Gi=`---
id: text-recognition
title: Text recognition (OCR)
aliases: OCR, text recognition
summary: Finding the lines of text on a photo and reading them, here to mask frame numbers, data strips and annotations on scanned film.
refs: liao2020, graves2006
---
**OCR** (optical character recognition) finds the text on an image and reads it. WebSfM
uses PaddleOCR's PP-OCRv5 mobile models in two steps:

- **Detection**: a network rates every pixel by how likely it is to lie inside a line of
  text; the regions above a threshold become boxes, turned with the text (DB, Liao et
  al., 2020).
- **Recognition**: each box is cut out upright and a second network reads it character
  by character, with a confidence for the whole line (CTC decoding, Graves et al., 2006).

On aerial film, text is printed beside the photograph (frame numbers, the camera's data
strip, a data card with dials) and sometimes on it (a mission code, the scale, a date).
Every frame carries a copy at the same place, so its features match between frames and
not with the ground. [Auto mask](guide:masks) ▸ Text masks it. The confidence of a reading
tells text from what only looks like it to the detector, such as roofs and field edges.
`,Hi=`---
id: triangulation
title: Triangulation
aliases: triangulate, triangulated, triangulating
summary: Intersecting the viewing rays of two or more posed cameras to recover the 3D position of the feature they both saw.
refs: hartley2004
---
**Triangulation** recovers a 3D point from its 2D observations once the cameras
are posed. Each observation back-projects to a ray from that camera centre
through that pixel; the world point is where the rays meet.

In practice they never quite meet. Keypoint positions carry noise, so the rays
pass near each other rather than intersecting, and the answer is the point that
minimises the disagreement. WebSfM solves the linear (DLT) form first — stack the
constraints $x \\times PX = 0$ from every view and take the smallest singular
vector — then, where accuracy matters, refines it with Gauss–Newton against the
true nonlinear criterion, the sum of squared
[reprojection errors](help:reprojection-error). The linear answer minimises an
algebraic quantity that is convenient rather than meaningful; the refinement is
what makes it the geometrically best point.

![Two rays through matched keypoints that stop just short of meeting, the midpoint of the gap marked inside an uncertainty ellipse stretched along the viewing direction, and a third camera's ray shrinking it.](assets/triangulation.svg)

Two things decide whether the result is trustworthy:

- **The [triangulation angle](help:baseline).** Rays that meet at a sharp angle
  pin the point down; near-parallel rays leave it free to slide along the
  viewing direction, and a one-pixel error becomes metres of depth error.
  WebSfM refuses to triangulate below a minimum angle rather than emit a point
  it cannot defend.
- **[Cheirality](help:cheirality).** The algebra happily returns points behind
  the cameras. A point must have positive depth in every view that observed it.

Triangulation runs at several points in the pipeline: creating new
[tie points](help:tie-point) as each camera registers, re-triangulating existing
ones after [bundle adjustment](help:bundle-adjustment) has improved the poses
(better poses mean previously failed points now succeed), and placing a
[GCP](help:ground-control-point) into the reconstruction's frame from its
marked observations.
`,Wi=`---
id: camera-intrinsics
title: Camera Intrinsics
aliases: intrinsics, intrinsic matrix, calibration matrix, K matrix, internal parameters
summary: The internal parameters of a camera — focal length and principal point — that map 3D rays in the camera frame onto 2D pixels.
---
**Camera intrinsics** describe how a particular camera turns light rays into
pixels, independent of where the camera is in the world. They are collected in
the calibration matrix $K$:

$$K = \\begin{bmatrix} f_x & 0 & c_x \\\\ 0 & f_y & c_y \\\\ 0 & 0 & 1 \\end{bmatrix}$$

- $f_x, f_y$ — the **focal length** in pixels along each axis (usually equal for
  square pixels). Larger values mean a narrower field of view.
- $c_x, c_y$ — the **principal point**, where the optical axis pierces the
  sensor, ideally near the image centre.

![The pinhole model in side view: a world point X, the ray from the camera centre through it meeting the image plane at distance f at a pixel, the optical axis meeting the plane at the principal point, and cy measured from the pixel array origin; u = f·X/Z + cx, v = f·Y/Z + cy.](assets/pinhole-projection.svg)

A 3D point in the camera frame projects to a pixel via $x = K\\,[R \\mid t]\\,X$,
where $[R \\mid t]$ is the [camera pose](help:camera-pose). So
accurate intrinsics are essential: if $K$ is wrong, every triangulated
[Tie Point](help:tie-point) and every depth estimate is systematically
distorted, and it shows up as a high [Reprojection Error](help:reprojection-error).
WebSfM resolves $K$ from the sensor's physical size and focal length (via EXIF or
a manual sensor definition) and falls back to a default field of view only when
nothing better is available.

Real lenses also bend rays in ways this ideal model ignores, so accurate
intrinsics go hand in hand with a [Lens Distortion](help:lens-distortion) model.
`,Vi=`---
id: camera-pose
title: Camera Pose
aliases: pose, poses, camera poses, extrinsics, exterior orientation
summary: Where a camera was and which way it pointed — the rotation and translation that map world coordinates into that camera's frame.
---
A **camera pose** (the *extrinsics*, or *exterior orientation* in photogrammetry)
is the camera's placement in the world: six numbers, three for position and three
for orientation. Together with the [camera intrinsics](help:camera-intrinsics) —
the *interior* orientation — it is everything needed to project a world point
into that image. Recovering the poses of all the images is what
[Structure from Motion](help:structure-from-motion) is for.

WebSfM stores a pose in the **OpenCV convention**, as a rotation $R$ and
translation $t$ that map a world point into the camera frame:

$$X_{\\text{cam}} = R\\,X_{\\text{world}} + t$$

Two consequences of that choice are worth memorising, because they are the
single most common source of interop bugs:

- $t$ is **not** the camera position. The camera centre is $C = -R^{\\top} t$.
- The camera looks down **+z**, with image **+y pointing down**. Other
  ecosystems differ — OpenGL-style formats (nerfstudio, 3DGS) want a
  camera-to-world matrix looking down −z with +y up, which is why every export
  that crosses that boundary does the axis flip in exactly one documented place.

![A world axis pair at the origin and a camera with its own rotated axes: the turn R from the world axes to the camera's, t as the arrow to the world origin in camera axes, and the camera centre C = −Rᵀ·t in world axes.](assets/camera-pose.svg)

Poses arrive in a project two ways. They can be **estimated** by the
reconstruction — the initial pair from the [essential matrix](help:essential-matrix),
every later camera by [PnP resection](help:pnp), and all of them jointly polished
by [bundle adjustment](help:bundle-adjustment). Or they can be **imported**,
from a flight log or GNSS/INS record; imported poses are not used as ground truth
for the solve, but they are valuable twice over — to preselect which image pairs
are worth matching, and afterwards as the reference for
[georeferencing](help:georeferencing) the finished reconstruction.

Exported poses (**Export ▸ Camera Poses**, either kind) and imported ones use the
photogrammetric convention instead, as Metashape and Pix4D write it: the camera
position X, Y, Z, and omega, phi and kappa for a rotation
$R_x(\\omega)\\,R_y(\\varphi)\\,R_z(\\kappa)$ from a photo whose y axis points up and whose
camera looks down −z onto the ground. The export does the conversion, so an estimated
pose written out and imported again is the same pose.
`,Ui=`---
id: fiducial-marks
title: Fiducial Marks
aliases: fiducials, fiducial mark, fiducial, interior orientation
summary: Reference marks exposed onto analogue aerial film, used to recover the geometry of a scan and tie scan pixels back to the camera's calibrated frame.
---
**Fiducial marks** are small reference targets — crosses, notches, or corner
wedges — built into an analogue aerial camera's frame so they expose onto every
negative alongside the image. Their positions in the camera's own coordinate
system are measured once at the factory and written into its **calibration
certificate**, in millimetres.

They exist to solve a problem digital imagery does not have. A scanned film frame
has no inherent relationship between scan pixels and the camera that took it: the
scanner's resolution is arbitrary, the film sits on the platen at an arbitrary
offset and slight rotation, and the film base itself may have shrunk unevenly
since 1970. Without correction, none of the reconstruction's assumptions hold —
the [principal point](help:principal-point) is unknown and the effective
[focal length](help:focal-length) in pixels is unknown.

![Left, a scanned film frame turned and offset on the scanner bed, its eight fiducial marks circled. An arrow marked affine fit leads to the right panel: the same frame in the camera's millimetre grid, axes aligned, the measured marks landing on their certified places and the principal point marked.](assets/fiducial-marks.svg)

Measuring the fiducials in the scan gives the correspondence that fixes this.
Each mark supplies a scan-pixel position paired with its certified mm position,
and fitting an affine transform through them recovers **interior orientation**:
the scan's true scale (pixels per mm, in each axis), its rotation, its offset,
and with them the principal point and the focal length expressed in pixels.

WebSfM keeps detection and calibration deliberately separate, because they are
different kinds of knowledge:

- **Detection** finds anonymous mark positions in each individual scan, by
  template search refined on the native-resolution crop.
- **Calibration** is the [sensor](help:sensor)-level metric identity — which
  slot is which, the certified mm coordinates, the focal length and principal
  point.

Only when both exist do they join, and the transform is applied **once at
ingest**, exactly like [lens distortion](help:lens-distortion): keypoints are
moved into one shared canonical pixel frame per sensor so that everything
afterwards can treat a film scan as an ordinary pinhole camera. Detections
without a calibration never alter the reconstruction — they are measurements
waiting for a certificate.
`,Xi=`---
id: fisheye-lens
title: Fisheye Lens
aliases: fisheye, fisheye lenses, fisheye camera, Kannala-Brandt, Kannala–Brandt, equidistant projection
summary: An ultra-wide lens that maps the angle of a ray, not its tangent, to image radius — so it can see far wider than any pinhole camera.
refs: kannala2006
---
A **fisheye lens** records a ray that arrives at angle $\\theta$ off the optical axis
at an image radius proportional to $\\theta$ itself, where a
[pinhole](help:camera-intrinsics) camera would put it at $f \\tan\\theta$. Because
$\\tan\\theta$ runs to infinity at 90°, a pinhole can never see a half-space; a
fisheye squeezes the edge of its field in instead, and action cameras, 360° rigs and
many drone wide-angle modes reach 120–190° this way. Straight lines bend strongly
everywhere except through the centre.

WebSfM uses the **Kannala–Brandt** model, the same one as OpenCV's fisheye module
and COLMAP's \`OPENCV_FISHEYE\`:

$$\\theta_d = \\theta\\,(1 + k_1\\theta^2 + k_2\\theta^4 + k_3\\theta^6 + k_4\\theta^8)$$

With every $k$ zero it is the plain *equidistant* fisheye ($r = f\\theta$), which is
close for most fisheye lenses when only the focal length is known. The sensor table
offers it with one, two or four terms (\`Fisheye (k1)\`, \`Fisheye (k1,k2)\`,
\`Fisheye (k1–k4)\`), matching COLMAP's \`SIMPLE_RADIAL_FISHEYE\`, \`RADIAL_FISHEYE\` and
\`OPENCV_FISHEYE\`. Note that $k_1$…$k_4$ here are terms in the ray angle, not the
Brown–Conrady radius terms of the same name.

Like any other [lens distortion](help:lens-distortion), the fisheye is removed once
at ingest so the rest of the pipeline stays pinhole. That has consequences:

- **Rays far off-axis are dropped.** A pinhole frame stretches a fisheye's rim by
  $1/\\cos^2\\theta$: one pixel of detection noise at 75° becomes about 15 pixels. Keypoints
  more than 75° off-axis are left out of the reconstruction.
- **Matches are verified in the pinhole frame**, where epipolar lines are straight, so
  [RANSAC](help:ransac) does not reject the curved matches near the rim.
- **Depth maps reach 60° off-axis.** Dense resamples each fisheye photo onto a pinhole
  canvas grown on each side to hold its field along the image axes, up to 60° off-axis;
  past that a pinhole pixel would be mostly interpolation. The canvas is larger than the
  photo, so depth maps take more memory than for an ordinary camera of the same size.
  The dense cloud and the orthophoto, which are built from the depth maps, cover the
  same field.
- **Bundle adjustment works in the recorded pixels.** A fisheye camera's observations are
  compared with the fisheye projection itself, not in the pinhole frame, so a pixel of
  error weighs the same anywhere in the frame, and
  [self-calibration](help:self-calibration) can refine the lens's own $k$ terms along with
  the focal length and principal point. After each refinement the keypoints are
  re-derived from the recorded pixels with the new lens, and dense products use the
  refined lens. A sensor that starts equidistant (all $k$ zero) is treated as
  uncalibrated, so **Auto** refines it; one with calibrated $k$ terms is left alone.
  Auto refines a four-term lens's $k_4$ last, on the pass after the one that first
  refined $k_3$, once the model is large enough for $k_3$. A $k_4$ that would fold the lens
  curve before the image corner is refused and that pass solved without it; the preset
  *Focal + principal point + k1–k4* refines all four from the start.
`,Zi=`---
id: focal-length
title: Focal Length
aliases: fx, fy, focal
summary: The distance from the lens to the sensor that sets the field of view — the fx/fy entries of the camera matrix.
---
**Focal length** is the distance from the lens's optical centre to the sensor
plane at which a distant scene comes into focus. It is what sets the field of
view: a long focal length magnifies a narrow slice of the world, a short one
takes in a wide angle.

It appears in two different units, and confusing them is a common source of
wrong reconstructions:

- **Millimetres** — the physical property, the number written on the lens and
  stored in EXIF (e.g. 152 mm for an aerial mapping camera).
- **Pixels** — what the projection math needs, the $f_x, f_y$ entries of the
  [camera intrinsics](help:camera-intrinsics) matrix $K$.

The bridge between them is the [sensor](help:sensor) size:

$$f_{\\text{px}} = f_{\\text{mm}} \\times \\frac{\\text{image width in px}}{\\text{sensor width in mm}}$$

so a focal length in millimetres is meaningless for reconstruction until the
sensor width is known too. $f_x$ and $f_y$ are equal for square pixels, which is
the normal case; they differ only for anamorphic pixels or a non-square scan.

![Two pinhole cameras with the same sensor width: a short focal length gives a 98° field of view, a long one 46°; f_px = f_mm × width_px / width_mm.](assets/focal-length-fov.svg)

**Why it matters.** Focal length is the parameter the reconstruction is most
sensitive to. Get it wrong and the geometry does not simply scale — it *bows*:
a too-short focal length makes a flat surface reconstruct as a dish, and the same
error propagates straight into depth maps and the DEM. WebSfM resolves $f_x$ from
EXIF plus the sensor definition where possible. When an image carries no focal at
all, it estimates one from the image pairs before reconstruction starts: for the right
focal length, every verified pair's [essential matrix](help:essential-matrix) has two
equal singular values, and the value most of the strongest pairs agree on pins it to a few
percent. Only when the pairs disagree, or are too few, does it fall back to a default
field of view (focal ≈ image width), logged loudly because it is a guess. Pairs of
vertical aerial photos look along nearly parallel axes, which do not fix the focal, so a
sensor of kind **Film** skips the pair estimate and starts from a typical mapping camera
instead: a 6-inch lens on 9-inch film (or the focal you entered), over a scan that keeps
the frame's margins. That lands within a few percent of most aerial cameras.

Because of that sensitivity, focal length is the first parameter
[self-calibration](help:self-calibration) refines, and usually the only one worth
refining on a small or weakly-constrained project.
`,Ki=`---
id: ground-sample-distance
title: Ground Sample Distance
aliases: GSD, ground resolution, ground sampling distance, pixel size on the ground
summary: How much ground one image pixel covers — the resolution limit that every downstream product inherits.
---
**Ground Sample Distance (GSD)** is the size of one image pixel measured on the
ground: 5 cm GSD means each pixel spans 5 cm of terrain. It is the resolution
budget for the entire project, and no downstream product can be genuinely finer
than the imagery it came from.

For a nadir photo it follows directly from the flying height, the
[focal length](help:focal-length) in pixels, and nothing else:

$$\\text{GSD} = \\frac{Z}{f_{\\text{px}}}$$

where $Z$ is the distance from camera to ground. Equivalently, in physical
units, $\\text{GSD} = Z \\cdot p / f_{\\text{mm}}$ for pixel pitch $p$. Fly twice as
high and the GSD doubles; the same camera at half the range resolves twice as
finely.

![Two cameras over flat ground, one at height Z and one at 2Z; one sensor pixel traced through each lens covers a ground patch twice as wide from 2Z: GSD = Z / f_px.](assets/gsd.svg)

GSD sets sensible defaults everywhere downstream, and asking for finer is asking
for interpolation rather than information:

- The [DEM](help:digital-elevation-model) cell size and the
  [orthophoto](help:orthophoto) pixel size. A DEM at half the GSD does not
  contain more terrain — it contains the same terrain plus interpolation noise.
- The dense fusion merge cell, which WebSfM sizes automatically at the median
  GSD across the block, so that one surface patch collapses to roughly one
  point.

GSD varies across a real project — terrain relief, oblique views, and changes in
flying height all move it — so a single number is always a median, and the
extremes matter for the steepest parts of the scene.
`,Yi=`---
id: image-footprint
title: Image Footprint
aliases: image footprint, image footprints, ground footprint, ground footprints, monoplotting
summary: The patch of ground an image covers: its four corners cast from the camera onto the terrain.
---
An image's **footprint** is the outline of the ground it shows. Cast a ray from the
camera through each image corner, using the [camera pose](help:camera-pose) and
[intrinsics](help:camera-intrinsics), and mark where it meets the ground: the four
points bound the footprint. A nadir image over flat ground gives a rectangle; a
tilted one a trapezoid that widens away from the camera.

Where a ray meets the ground depends on what the ground is taken to be. A
horizontal plane is simple but wrong over relief: a footprint over a valley is too
small, and one over a ridge too large. Following a
[DEM](help:digital-elevation-model) instead is **monoplotting**: along each ray,
find the point where the ray drops to the terrain height below it. The camera and
terrain heights must share a [vertical datum](help:vertical-datum), or every
footprint is scaled by the same error.

Footprints are approximate: lens distortion is ignored, and only the corners are
cast, so the edges between them are straight. They are good enough to see coverage and to choose which images can
overlap ([preselection](help:preselection)).
`,Qi=`---
id: image-mask
title: Image Mask
aliases: image masks, mask, masks, masked, masking
summary: A per-image overlay marking pixels to ignore, such as sky, the operator or a film border, so feature detection and dense matching skip them.
---
Some pixels in a photo should never take part in a reconstruction: the sky, moving
water, people and cars that moved between shots, the operator's shadow, a drone's
landing gear, the turntable under an object, or the film border, fiducial frame and
scanner background of a scanned aerial photo. They give no stable surface, or worse,
a false one. An **image mask** marks them.

In WebSfM a mask marks the pixels to **exclude**, drawn in red over the image;
everything unmasked is used. A mask acts on:

- **Feature detection.** [Keypoints](help:keypoint) in masked areas are dropped
  before the per-image keypoint limit applies, so a masked film border does not use
  up the keypoint budget.
- **Depth maps and the dense cloud.** Masked pixels get no depth, so nothing from
  them reaches the [dense cloud](help:point-cloud). Masked areas of the neighbouring
  images are also kept out of the matching, so a high-contrast border cannot produce
  false matches.
- **Image quality.** [Sharpness](help:image-sharpness) and exposure are scored on the
  unmasked pixels only. A transparent background (a photo cut out by a background
  remover) is left out the same way, so it does not count as underexposed.

A mask takes effect the next time a stage runs. Changing a mask does not alter
results that already exist, so rerun detection, or the dense stages, afterwards.

![A drone photo with the sky and a landing leg painted red, gold keypoint circles only on the unmasked ground; beside it the photo's depth map, near ground yellow to far ground blue, with the sky and the leg left empty.](assets/image-mask.svg)

**Making masks.** In the image viewer, paint with a brush, erase, draw rectangles, or
use **Smart Select**: click an object and a segmentation model (SAM2) outlines it,
then mask the outline or keep only it and mask the rest.
An image file can be imported as a mask: with transparency, its opaque or bright
pixels become excluded; without (a JPEG, a black-and-white PNG), its black pixels do,
as in Metashape and COLMAP.
The **Mask Manager** applies one mask to every image of the same size at once, for an
obstruction fixed in the camera's view. **Auto Mask** excludes a border of a set
width on each side, for film scans, and fiducial detection can mask the scanner
background outside the detected film frame. A mask is two-dimensional and belongs to
one image; to limit the dense stages to a part of the scene in 3D, use a
[Region](guide:model-tools) instead.
`,Ji=`---
id: image-sharpness
title: Image Sharpness
aliases: blur score, Laplacian variance, variance of the Laplacian, motion blur, blurry images
summary: A score for how much fine detail an image holds, the variance of its Laplacian. Blurry photos are found by comparing each image's score with the rest of the batch.
---
Blur costs a reconstruction silently: fewer [keypoints](help:keypoint), weaker
matches, thin or patchy dense coverage, and never an error message. The usual
causes are motion blur from a drone moving during the exposure, missed focus, and a
shallow depth of field. It is hard to spot in thumbnails, which is why it is worth
measuring.

**Measuring it.** Blur removes the high frequencies of an image: the sharp edges
and fine texture. The **Laplacian**, a 3×3 second-derivative filter, responds only
to such rapid changes, so the spread (variance) of its response over the image drops
steadily as blur grows. That variance is the sharpness score:

$$\\nabla^2 I = \\begin{bmatrix} 0 & 1 & 0 \\\\ 1 & -4 & 1 \\\\ 0 & 1 & 0 \\end{bmatrix} * I, \\qquad \\text{sharpness} = \\operatorname{Var}(\\nabla^2 I)$$

**Only relative values mean anything.** The raw number depends on the scene as much
as on the focus: a sharp photo of a snowfield scores below a slightly soft photo of
a city. So WebSfM never compares it with a fixed threshold. It ranks each image
against the **median of the batch**: a photo half as sharp as the typical one in
the same flight is suspicious, whatever the absolute numbers. The score also depends
on resolution, because the Laplacian works per pixel, so every image is first
resampled to the same analysis size (1,024 px on the long side). Cameras of
different resolution are then comparable.

![The same patch sharp and motion-blurred, each beside its Laplacian: busy for the sharp patch, faint for the blurred one. A histogram of the Laplacian values is wide for the sharp patch (variance 1.00) and narrow for the blurred one (variance 0.10).](assets/image-sharpness.svg)

In WebSfM, **Tools ▸ Images ▸ Image quality** scores every image. Pixels under an
[image mask](help:image-mask) are left out, so the edge of a mask cannot read as
detail. Images below **Blurry below** (0.5 × the median by default) are flagged, as
are images with more than a quarter of their pixels crushed black or blown white.
Flagged images can be put in a group for review or removed. A photo sharp in only one
corner (shallow depth of field) may still be flagged, so check it before removing it.
See [Image Quality, Region and Orientation](guide:model-tools).

**Import ▸ Video** uses the same score to avoid blurry frames, measured at 512 px
and compared with the median of the nearby moments in the video rather than of a
whole batch (see [Import Video](guide:video-import)).
`,eo=`---
id: lens-distortion
title: Lens Distortion
aliases: distortion, radial distortion, barrel distortion, pincushion distortion, brown-conrady
summary: The way a real lens bends straight lines into curves, breaking the ideal pinhole model — corrected before reconstruction.
refs: brown1966
---
**Lens distortion** is the deviation of a real lens from the ideal
[pinhole](help:camera-intrinsics) projection. Instead of mapping straight lines
in the world to straight lines in the image, a physical lens bends them: wide
lenses bow lines outward (*barrel* distortion), and some lenses pull them inward
(*pincushion* distortion). The effect grows with distance from the image centre
and is largest in the corners.

![A square grid three times: undistorted, barrel with the edges bowed outward and arrows showing each node pulled toward the centre more the farther it is, and pincushion with the edges pulled inward.](assets/lens-distortion.svg)

Left uncorrected, distortion pushes keypoints off their true projected positions
and inflates [Reprojection Error](help:reprojection-error), because the geometry
of the rest of the pipeline assumes a perfect pinhole camera.

WebSfM models distortion with the **Brown–Conrady** coefficients (radial terms
$k_1$–$k_3$ and tangential terms $p_1, p_2$), their **rational** extension (OpenCV's
\`CALIB_RATIONAL_MODEL\`, which adds $k_4$–$k_6$ in a denominator and suits wide lenses),
or a [fisheye](help:fisheye-lens) model for ultra-wide lenses. Whichever model a
[sensor](help:sensor) uses, the distortion is removed **once at ingest**: keypoints
are undistorted up front so that triangulation and bundle adjustment can treat every
camera as an ideal pinhole, and the dense stages resample each photo the same way. This
keeps the core math simple and uniform rather than threading distortion parameters
through every stage.
`,to=`---
id: multispectral-rig
title: Multispectral Camera
aliases: multispectral camera, multispectral, camera rig, band image
summary: A camera with one lens per spectral band, all triggered together. Each capture is one photo per band, and the lenses sit at fixed offsets from each other.
---
A multispectral camera such as a MicaSense RedEdge or Altum has a separate lens and
sensor for each band (blue, green, red, red edge, near infrared, often panchromatic and
thermal). One trigger makes a **capture**: one single-band image per lens, taken at the
same moment. The lenses are a few centimetres apart and turned slightly against each
other; the camera records these offsets per band, relative to a **reference band**.

WebSfM reads the bands and captures from the photos' metadata. Each band becomes its
own [sensor](help:sensor), because each lens has its own calibration. Captures the
camera took of its calibration panel are disabled when imported, so alignment leaves
them out.

In [bundle adjustment](help:bundle-adjustment) the photos of one capture share one
pose, and each band is seen from its lens offset to the reference band, refined from
the matches. Bands that match nothing, such as thermal, take their pose from their
capture.
`,ao=`---
id: panoramic-camera
title: Panoramic camera
aliases: panoramic camera, panoramic cameras, optical-bar camera, optical bar camera, panoramic strip, panoramic strips
summary: A camera that sweeps its lens across the scene and exposes a long strip of curved film, so one frame covers a wide angle at a long focal length; no single pinhole describes it.
---
A **panoramic camera** turns its lens across the scene during the exposure, and the
film lies on a curved platen, a cylinder round the lens's axis. The KH-9 Hexagon and
KH-4 Corona reconnaissance satellites carried such *optical-bar* cameras: the KH-9's
had a 1.5 m focal length and swept about 120°, so one frame is a strip of film more
than two metres long and 15 cm high, sharp from edge to edge.

Along the strip, film position measures the scan angle (arc length = focal length ×
angle), not the distance from a centre. A [frame camera](help:camera-intrinsics)'s
pinhole model therefore fits only a small part of a strip. A few degrees of it,
though, can be resampled exactly into a pinhole image of the camera turned to that
angle, which is how WebSfM reconstructs panoramic strips: as segments, each a frame
camera of its own (see [Split Panoramic Strips](guide:panoramic)).

The satellite also moves while the lens sweeps, several kilometres in one scan, so
the strip is not exposed from one point. Giving every segment its own pose takes up
most of that. A full panoramic model with the scan rate and the satellite's motion is
not built in.
`,ro=`---
id: principal-point
title: Principal Point
aliases: image centre, image center, cx, cy
summary: The pixel where the optical axis meets the sensor — the image centre, stored as (cx, cy) in the camera matrix.
---
The **principal point** is where the lens's optical axis pierces the sensor: the
one pixel that a ray straight down the axis lands on. It is stored as
$(c_x, c_y)$ in the [camera intrinsics](help:camera-intrinsics) matrix, and it is
the origin that projection measures image coordinates from.

For a well-built camera it sits near the geometric centre of the image, and
initialising it to $(\\text{width}/2, \\text{height}/2)$ is a good default. It is
*not* exactly the centre in practice — the sensor is never mounted perfectly
concentric with the lens, and any crop, resize, or off-centre scan shifts it.
Two cases in this app move it a long way from the middle:

- **Film scans**, where the principal point is a calibrated property of the
  camera reported in its calibration certificate, recovered through the
  [fiducial marks](help:fiducial-marks) rather than assumed.
- **Tiled or cropped imagery**, where the principal point must be translated by
  the same offset as the crop.

![An image frame with the image centre as a cross and the principal point (cx, cy) as a red dot a little off it, where the optical axis arrives; the offset dimensioned as Δx and Δy.](assets/principal-point.svg)

**Why it matters, and why it is hard.** A wrong principal point tilts and shifts
the whole reconstruction rather than distorting it locally, so it is easy to miss
in the [reprojection error](help:reprojection-error) statistics. It is also
strongly correlated with the camera's translation: moving the principal point and
sliding the camera sideways produce nearly the same image, which is why
[self-calibration](help:self-calibration) refines it only after focal length has
settled and enough well-spread observations exist to separate the two. Refining
$c_x, c_y$ too early on a small block is a reliable way to make a reconstruction
worse while the reported error goes down.
`,no=`---
id: reflectance-calibration
title: Reflectance Calibration
aliases: reflectance, calibration panel, reflectance panel, sun sensor, downwelling light sensor, DLS, radiance
summary: Turning what a camera measured (radiance) into what the ground reflects (reflectance), with a panel of known reflectance or a sensor that measures the incoming light.
refs: micasense2017
---
A camera measures **radiance**: the light that reaches each pixel. It depends on the
ground and on the sunlight, which changes with the time of day and every passing cloud.
**Reflectance** is the share of the incoming light the ground sends back, 0 to 1; it
belongs to the ground alone, so maps from different flights and days compare.

A multispectral camera records what it needs to compute radiance from its raw values:
black level, gain, exposure time, vignetting and a calibration per band. Two sources give
the incoming light:

- A **calibration panel** of known reflectance (its albedo per band, printed on it),
  photographed on the ground before or after the flight: reflectance = albedo ×
  radiance / the panel's radiance.
- A **sun sensor** (downwelling light sensor, DLS) on top of the drone, measuring the
  irradiance E at every photo: reflectance = π × radiance / E.

Combined, the panel sets the scale and the sun sensor follows the light through the
flight. A thermal band needs neither: its values are temperatures.
`,so=`---
id: reseau
title: Reseau
aliases: reseau, reseau grid, reseau crosses, réseau
summary: A grid of small crosses on a glass plate in front of the film, exposed onto every frame, whose measured positions reveal how the film was placed on the scanner and how it has deformed.
---
A **reseau** (French for *network*) is a regular grid of fine crosses etched onto a
glass plate that sits directly in front of the film in some metric cameras, such as
the KH-9 Hexagon mapping camera (a 1 cm grid). Every exposure records the crosses
together with the scene. Their true positions are known from the camera's
calibration, so where they land in a scan says two things at once:

- how the scan is placed — the shift, rotation and pixel size the scanner gave it,
  as [fiducial marks](help:fiducial-marks) also do;
- how the film itself has stretched, shrunk or warped since it was exposed. With
  hundreds of crosses instead of four fiducials, that deformation is measured
  locally, centimetre by centimetre, not only as an overall scale.

Film bases change size unevenly with age, humidity and processing. Tens of
micrometres are common, several pixels of a fine scan, and an
[affine](help:fiducial-marks) fit of a few fiducials cannot remove a deformation that
varies across the frame. Correcting each scan by its own crosses puts every image
point back where the camera exposed it.

The crosses are also features a matcher can latch onto: they sit at the same scan
position in every image, so matches between them carry no information about the
scene. The **stationary points** filter in Match Features removes them.
`,io=`---
id: rolling-shutter
title: Rolling Shutter
aliases: rolling shutter, readout time, electronic shutter
summary: A sensor that reads its rows one after another instead of all at once. A camera moving during the readout sees each row from a slightly different place.
refs: vautherin2016
---
Most small drones have no mechanical shutter: the CMOS sensor exposes and reads its
rows from top to bottom over the **readout time**, a few tens of milliseconds. At
10 m/s over 30 ms the drone moves 30 cm between the first and the last row, several
pixels at a centimetre [GSD](help:ground-sample-distance).

A model that assumes every row was read at once explains such photos surprisingly
well: the whole block shears and bends a little, and the residuals stay small. The
error shows where something independent measures it, at check points and in the
heights.

WebSfM can model it in [bundle adjustment](help:bundle-adjustment): each camera's
pose is the one at the middle of its readout, each row is seen from where the camera had moved
to by then, the motion taken from the photos taken just before and after it, and the
readout time is solved per camera group. Depth maps, orthophotos and textures then
read each photo moved onto that pose. A mechanical or global shutter
has none of this, and the model only adds an unknown there.
`,oo=`---
id: sensor
title: Sensor
aliases: sensors, camera model, sensor group
summary: A camera definition shared by many images — sensor size, focal length and distortion — so one set of intrinsics is solved for the whole group.
---
A **sensor** in WebSfM is not a piece of hardware but a *grouping*: the set of
images that were taken with the same camera in the same configuration, and
therefore share one set of [camera intrinsics](help:camera-intrinsics). Every
image is assigned to exactly one sensor.

The grouping is what makes calibration tractable. A hundred photos from one
camera give a hundred [poses](help:camera-pose) but only *one* focal length,
principal point and distortion model to solve for — a hundred times more
evidence per parameter than treating each image independently. Splitting a group
that should be shared (or merging two that should not be) is one of the more
consequential mistakes available in the project setup, because it changes what
[self-calibration](help:self-calibration) is even allowed to conclude.

A sensor definition carries:

- **Physical sensor size** in millimetres, which converts a
  [focal length](help:focal-length) in mm into pixels.
- **Focal length**, from EXIF or entered by hand.
- A **lens model** — pinhole, radial, radial2, full Brown–Conrady, rational, or one
  of three [fisheye](help:fisheye-lens) models — declaring how the lens projects and
  which coefficients this camera actually uses. Only the active model's terms are
  applied and refined; declaring more terms than the data supports invites
  overfitting. A fisheye must be chosen by hand (or named in an imported
  calibration): its coefficients alone do not say so.
- A **kind**: a normal digital camera, or \`film\` for a scanned analogue frame,
  which additionally carries [fiducial marks](help:fiducial-marks) and a
  calibration certificate. A film sensor without marks works on the scan's pixels,
  like a digital one, with its focal guessed from a typical aerial camera.

![Two sensor groups: five drone photos pointing at one shared box of intrinsics (focal length, principal point, distortion), and three film scans pointing at another; under each photo its own pose R, t, the only thing that differs within a group.](assets/sensor-grouping.svg)

WebSfM auto-groups images into sensors from EXIF (camera make, model, focal
length, image dimensions), which is right for most digital projects. Scanned film
names no camera, so scans are grouped by roll, the file name without its frame
number; the make and model a film scanner writes are not taken as the camera.
Frames of a roll cropped a few pixels apart share its sensor, which takes their
median width and height, with the principal point at its centre. It
has to be corrected by hand when that is still misleading — a zoom lens used at
different settings, two physically different cameras that report the same model
string, or one camera spread over several rolls (Images ▸ Group by ▸ Sensors
shows and changes it). Frames extracted from a video carry no EXIF; they get one
sensor per video (named after it), since all frames of a video come from one
camera. A group whose scan formats or fiducial fits point to more than one camera
is marked in the Sensors list, and **Split camera group…** splits it
([Camera groups](guide:camera-groups)).
`,lo=`---
id: bundle-adjustment
title: Bundle Adjustment
summary: A joint, nonlinear refinement of every camera pose and 3D point together, minimizing total reprojection error across the whole reconstruction.
refs: triggs2000, agarwal2010, nash1990
aliases: BA
---

Bundle adjustment (BA) is the final polish of the sparse reconstruction. It
refines all camera poses and 3D [tie points](help:tie-point) *at once* by
minimizing the sum of squared [reprojection errors](help:reprojection-error)
over every observation. Doing it jointly — rather than fixing cameras and points
separately — lets error spread out evenly instead of accumulating, which is what
keeps a long strip of images from drifting.

WebSfM runs a Levenberg–Marquardt solver with a Schur complement (points
eliminated first, cameras solved, points back-substituted) and analytic
Jacobians, which scales far better than a dense solve as the point count grows.
The camera system is solved exactly (a sparse Cholesky factorisation) while it fits
in the browser's memory; on a very large project, with thousands of photos that
mostly see each other, it is solved iteratively without being stored (conjugate
gradients on the implicit camera system, as Ceres' iterative Schur), which reaches
the same result in far less memory. Optionally it also refines the shared per-sensor [camera intrinsics](help:camera-intrinsics)
in the same optimisation.

![Three cameras and six points before and after bundle adjustment: before, red arrows on each image plane run from where a point projects to its measured keypoint; after, cameras and points have moved together and the arrows are gone. Beside it, the Jacobian: one row per observation, each touching one camera block and one point block.](assets/bundle-adjustment.svg)

An adaptive Huber loss down-weights outlier observations so a handful of
bad matches can't drag the whole solution off course. Setting the iteration
count to 0 skips BA entirely, leaving the incremental PnP poses unrefined.
`,ho=`---
id: cheirality
title: Cheirality
aliases: cheirality check, positive depth, in front of the camera
summary: A geometric check ensuring a triangulated 3D point lies in front of the cameras that observed it, not behind them.
---
**Cheirality** is a validity check applied during triangulation. The word refers
to the "handedness" or sign of a point's depth — whether it sits in front of a
camera or behind it.

The algebra of intersecting two viewing rays can produce a solution that is
mathematically valid but physically impossible: a point that would have to exist
*behind* the lens to satisfy the equations. This matters most when recovering
relative pose from the [Essential Matrix](help:essential-matrix), whose
decomposition yields four candidate camera configurations — only one of which
places the scene in front of both cameras.

![Four two-camera diagrams, one per (R, t) from an essential matrix: in the first the triangulated point lies in front of both cameras; in the others it lies behind both, behind camera A, or behind camera B, the rays behind a camera drawn red and dashed.](assets/cheirality.svg)

WebSfM enforces cheirality by requiring every triangulated [Tie Point](help:tie-point)
to have positive depth in all the cameras that observed it. Points that fail the
check are discarded, and the pose hypothesis that satisfies it for the most
points is the one kept.
`,co=`---
id: descriptor
title: Descriptor
aliases: descriptors, feature descriptor, SIFT descriptor
summary: A fixed-length vector summarising the image patch around a keypoint, compared across images to find matches.
refs: lowe2004, arandjelovic2012
---
A **descriptor** is the numeric fingerprint of the pixels surrounding a
[Keypoint](help:keypoint). Detection answers *where* an interesting point is;
the descriptor answers *what it looks like*, in a form two images can be
compared through. Without it, matching would have to compare raw pixel patches —
which fails the moment the second photo is rotated, closer, or differently lit.

A descriptor is built to be stable under exactly those changes. [SIFT](help:sift)
takes the patch at the keypoint's own scale, rotates it to the patch's dominant
gradient orientation, and accumulates gradient directions into a 4×4 grid of
8-bin histograms — 128 numbers, normalised so that a uniform brightness or
contrast change leaves them unmoved. Two descriptors are then compared by plain
Euclidean distance: small distance, similar appearance.

![A keypoint's patch with a 4×4 grid turned to its dominant orientation, one cell highlighted; that cell's gradient directions summed into 8 bins, drawn as a rose of arrows and as a bar chart. 4 × 4 cells × 8 bins = 128 numbers.](assets/sift-descriptor.svg)

**Descriptor width is per-detector, not a universal constant.** WebSfM ships four
detectors: SIFT, DISK and ALIKED at 128 dimensions, and SuperPoint at 256 (ALIKED,
DISK and SuperPoint are learned detectors).
The width travels with the descriptors through matching, because slicing a flat
descriptor buffer at the wrong width silently produces nonsense rows rather than
an error. SIFT descriptors are kept as one byte per number (RootSIFT scaled by 512, as
COLMAP keeps them), 128 bytes a keypoint; the learned detectors' as 32-bit floats.

Nearest-neighbour distance alone is a weak test — a repetitive façade offers many
near-equal candidates — so matching accepts a pair only if the best match is
clearly better than the second best (the [Lowe ratio test](help:lowe-ratio-test)),
and the surviving pairs are then checked geometrically with
[RANSAC](help:ransac).
`,uo=`---
id: keypoint
title: Keypoint
aliases: keypoints, feature, features, feature point, interest point
summary: A distinctive, repeatably-detectable image location (a corner or blob) used as an anchor for matching between photos.
refs: lowe2004, detone2018, tyszkiewicz2020, zhao2023, lindenberger2023
---
A **keypoint** is a distinctive point in an image — typically a corner or a
blob-like region — that can be detected reliably even when the same scene is
viewed from a different angle, distance, or lighting condition. Keypoints are
the raw material of Structure-from-Motion: everything downstream is built on
finding the *same* physical feature across multiple photos.

WebSfM detects keypoints with **SIFT** (Scale-Invariant Feature Transform) by
default, which finds extrema across image scale so that a feature is recognisable
whether it appears large or small. The learned detectors ALIKED, DISK and
SuperPoint are the alternatives, for matching with LightGlue. Each keypoint carries
a position and a **descriptor** (128 numbers for SIFT, DISK and ALIKED, 256 for
SuperPoint) — a compact fingerprint of the surrounding pixels that lets two
keypoints be compared numerically.

![Two overlapping photos of the same scene, keypoints drawn as gold circles sized by scale with an orientation tick, green lines joining correct matches between the photos and one red dashed line joining a house corner to a rock: a wrong match.](assets/keypoint-matches.svg)

When a keypoint in one image is paired with a keypoint in another (see
[RANSAC](help:ransac) for how spurious pairs are filtered), the result is a
match. Chaining matches of the same feature across many images forms a
[Track](help:track), and a track that is triangulated in 3D becomes a
[Tie Point](help:tie-point).
`,mo=`---
id: match-graph
title: Match Graph
aliases: match graphs, image graph, view graph, connectivity graph
refs: brandes2007
summary: The graph whose nodes are images and whose edges are verified matched pairs — the connectivity that determines what can be reconstructed at all.
---
The **match graph** has one node per image and one edge per verified image pair,
weighted by how many inlier matches that pair survived with. It is the structural
summary of the whole matching stage, and reading it explains most reconstruction
failures faster than any error statistic.

The rule it enforces is blunt: **only a connected component can be
reconstructed**. Images in a separate component share no observations with the
main model, so no chain of [tracks](help:track) reaches them and no amount of
[bundle adjustment](help:bundle-adjustment) will bring them in. If a survey
splits into two components, the outcome is two reconstructions in unrelated
coordinate frames, not one incomplete one.

![An image graph with edge thickness by inlier count: a densely connected cluster, a second group joined to it by one dashed weak pair (a fragile bridge), and a detached component with no edge to the rest.](assets/match-graph.svg)

Three properties matter when reading it:

- **Components.** How many disconnected groups exist, and which images ended up
  isolated. An unregistered image is nearly always a graph problem, not a solver
  problem.
- **Bridge edges** (articulation edges, "fragile links"). A single edge whose
  removal disconnects the graph is a structural weakness: one long strip joined
  to another by one pair means the entire relative geometry of the two halves
  rests on that pair being correct.
- **Density.** Many redundant edges give bundle adjustment cycles to average
  errors around; a chain-like graph has none, and drifts.

**Verified does not mean true.** Repetitive structure — a snowfield, a regular
façade, ocean texture — can produce a pair that passes every count and inlier
test while relating two images that do not overlap at all. Such a pair rarely
registers a camera on its own: registration needs 2D–3D correspondences that agree
with points the rest of the graph already built, and the track filter and robust
bundle adjustment reject observations that disagree with the model. When one does
win, Sparse Model's check of every pair against the finished model names it.
[Cycle consistency](help:cycle-consistency) is the classic graph-level check, but it
is only as reliable as the pairwise rotations it composes.

Pairs can also be **disabled by hand** from the match list or the graph view — a
reversible exclusion for a pair that is visibly wrong. Disabled pairs stop
contributing everywhere the reconstruction reads the graph. The match list's
**Model** column shows the check: *may be false* for a pair that holds a photo where
most of that photo's pairs disagree (the one to exclude), *overruled* for a likely
false pair the model already ignored, *disagrees* for a pair whose photo sits wrong.

**The graph view** (View ▸ Inspect ▸ Matches ▸ Graph) places the photos in one of three
layouts. **Model** puts each photo where the sparse model put its camera, seen from
above, turned to the camera positions when the photos have any; **Geographic** where it was taken (EXIF GPS or imported camera positions);
**Force** by the matches alone. In the first two, a photo without a position sits
among the photos it matches, and a group with no link to the rest sits apart: both
are worth a look. Force spaces the photos so that distances on screen follow
distances through the graph, read from each photo's strongest pairs (Pivot MDS),
which brings out the shape of a flight grid, a strip or a ring of photos; weak pairs
are drawn but do not pull. A layout comes out the same each time, so **Reset layout**
only undoes the photos you dragged.
`,po=`<!--
  Glossary entry schema (documented once here, applies to every file in src/glossary/):

  ---
  id: kebab-case-id       # required, must match the filename (without .md)
  title: Display Title    # required, shown as the tab/tooltip heading; also an auto-link alias
  summary: One or two sentences shown in the hover tooltip. Keep it short.
  aliases: extra phrase, another one   # optional; extra words that auto-link to this entry
  refs: lowe2004, nister2004          # optional; keys of src/core/help/references.js, shown as "Sources"
  ---
  Markdown body shown in the full modal tab when the term is opened.
  - Link explicitly with [label](help:other-entry-id) — opens/focuses that tab.
  - Any occurrence of another entry's title/alias auto-links; to suppress a
    specific one, wrap it: <span class="no-help">bundle adjustment</span>.
  - Math: $inline$ and $$block$$ via KaTeX. Images: ![alt](assets/foo.png)
    (files under src/glossary/assets/). Standard markdown otherwise.

  Wanted-image markers: a figure that would help but does not exist yet is
  recorded as an HTML comment at the spot it belongs, so it renders as nothing
  and stays greppable — \`grep -rn 'TODO(image)' src/glossary\`. The marker is an
  HTML comment whose text starts "TODO(image): assets/NAME.svg - " followed by a
  description of what the figure must show. To fulfil it, drop the file in
  src/glossary/assets/ and replace the comment with a normal
  ![alt](assets/NAME.svg).

  Two rules for those comments (both enforced by glossary.test.js):
    - no '>' inside them. The auto-linker walks rendered HTML as a tag/text
      stream, and a '>' would end the pseudo-tag early, leaking the rest as
      visible text.
    - no comment-closing sequence inside THIS block either — the leading-comment
      strip is non-greedy and would end the schema block at the first one,
      leaving the rest above the frontmatter.
-->
---
id: reprojection-error
title: Reprojection Error
summary: The pixel distance between a 3D point projected through a camera and the 2D keypoint it was actually observed at.
aliases: reprojection errors
---

Reprojection error is the residual that camera pose estimation and
[bundle adjustment](help:bundle-adjustment) try to minimize: take a 3D
[tie point](help:tie-point), project it through a camera's pose and
[intrinsics](help:camera-intrinsics), and measure the distance in pixels between
that projection and the [keypoint](help:keypoint) it was matched from. A low
reprojection error means the recovered geometry is self-consistent — the cameras
and the 3D structure genuinely agree on where each feature is.

It is the common currency of quality across the pipeline. Pose estimation and
bundle adjustment minimise it; [RANSAC](help:ransac) uses it as the inlier test
that separates good correspondences from outliers. A lower threshold during PnP
RANSAC is stricter — fewer correspondences pass as inliers, but the ones that do
are better localized. Typical values are 1–4 px depending on image resolution and
keypoint precision.
`,fo=`---
id: self-calibration
title: Self-Calibration
aliases: self calibration, auto-calibration, refine intrinsics, intrinsics refinement
summary: Letting bundle adjustment solve for the camera's internal parameters alongside the poses and points, instead of trusting the values it was given.
---
**Self-calibration** means treating the [camera intrinsics](help:camera-intrinsics)
as unknowns to be solved rather than constants to be trusted. The same
[bundle adjustment](help:bundle-adjustment) that refines poses and points also
adjusts [focal length](help:focal-length),
[principal point](help:principal-point) and
[distortion](help:lens-distortion) coefficients, driving them to whatever values
make the observations most consistent.

It is on by default here for a simple reason: the intrinsics WebSfM starts from
are usually estimates. EXIF focal lengths are rounded and sometimes wrong, sensor
sizes are looked up rather than measured, and a scanned film frame has no EXIF at
all. Because intrinsics are shared across a [sensor](help:sensor) group, one
focal length is constrained by every observation in the group, and there is
genuinely enough evidence to recover it.

![Left, a block reconstructed with a focal length too short: the flat ground bends into a bowl above the true level, and the residuals in one image point outward, growing toward the corners. Right, after self-calibration: the ground lies flat and the residuals are noise.](assets/self-calibration.svg)

**The danger is overfitting.** Every parameter freed is a parameter the solver can
misuse to absorb noise, and some are badly correlated with each other — the
classic pair being principal point against camera translation, which produce
nearly identical images and so cannot be separated from a small, weakly-varied
block. The reported error drops while the geometry gets worse; the signature is
the "dome" or "bowl" artefact, a flat surface reconstructed as curved.

A second correlation decides the heights of a **nadir block flown at one height**:
focal length against camera distance. Pointed straight down, a longer focal and a
higher camera see the same image, so the photos barely fix the focal, and the distortion
terms can trade with it. Accurate camera positions fix the cameras, so whatever error
is left in the focal moves the ground instead. A lens model that fits the observations
better can therefore give worse heights. Ground control, oblique photos or a second
flying height separate the two.

WebSfM's default is therefore a **staged schedule** rather than all-parameters-at-once:
refine $f, k_1$ during registration, then escalate to $k_2$, then the principal
point and the decentring terms $p_1, p_2$, then $k_3$ — each unlocked only once the
camera and observation counts justify it. The radial terms $k_2$ and $k_3$ join while
the photos are still being registered: fitted with $k_1$ alone, a strongly distorted
lens is placed with a radial term well short of its own, and a nadir block keeps the
bend this leaves, a dome in its heights, after the lens is corrected. A four-term fisheye's $k_4$ comes last, on
the pass after $k_3$ was first refined. The decentring terms are also tested: the
first solve that frees them runs with and without them, and they stay only where they
clearly lower the reprojection error, as they do for a decentred drone lens. Under
RTK or PPK camera positions they stay without the test: with the camera heights held, even
a decentring too small to show in the reprojection error moves the ground heights. When a
sensor already carries a calibrated distortion model, self-calibration is switched off
instead and the calibration is kept.

Bundle adjustment fits the observations **in the pixels the lens recorded**, with the
whole lens as unknowns, as COLMAP and Metashape do. The steps before it work on a
pinhole view of the keypoints, the recorded pixels undistorted by the current lens,
which is re-derived each time a solve refines the lens. The solved lens is recorded
per sensor, and dense reconstruction uses it so its rasters land in the same frame as
the sparse cloud.
`,go=`---
id: sift
title: SIFT
aliases: scale-invariant feature transform
summary: Scale-Invariant Feature Transform — the detector/descriptor that finds keypoints and their 128-d descriptors.
refs: lowe2004, arandjelovic2012
---
**SIFT** (Scale-Invariant Feature Transform) is the classic feature detector and
descriptor, and WebSfM's default. Its defining property is in the name: it finds
the same physical feature whether it appears large or small in the frame, which
is what lets photos taken from different distances be matched at all.

It works on a **scale space** — the image blurred by progressively larger
Gaussians, stacked into octaves that halve in resolution. Subtracting adjacent
blur levels gives a Difference-of-Gaussian (DoG) pyramid, a cheap approximation
of a blob detector. A [Keypoint](help:keypoint) is a point that is a local
extremum in the DoG pyramid across *both* image position and scale, refined to
sub-pixel accuracy; the scale at which it fired becomes the keypoint's own
scale, and that is what makes the subsequent [Descriptor](help:descriptor)
scale-invariant.

![Left, the Gaussian scale space: one photo blurred more and more, in two octaves, the second at half the size. Middle, the differences of adjacent blur levels, where blob-like structure lights up red or blue at its own scale. Right, three stacked 3×3 grids for the scale above, this scale and the scale below: the centre cell is a keypoint when it is larger or smaller than all 26 neighbours.](assets/sift-scale-space.svg)

Two filters keep the output honest. Low-contrast extrema are discarded, and
extrema lying along an edge — where the position is well-determined across the
edge but slides freely along it — are rejected by an edge-response test. WebSfM
adds a third: one strong blob can fire as an extremum on several adjacent
scales, producing a cluster of index-distinct keypoints within a couple of
pixels, so near-duplicate positions are suppressed at detection time.

The tunable that matters most in practice is the **contrast threshold**: lower it
to get more keypoints on flat, low-texture surfaces such as snow and ice, raise
it to keep only strong, well-localised features. An image that finds fewer than half
the keypoint cap is detected again at half the threshold automatically. Detection resolution is the
other lever — SIFT cost scales with pixel count, and downscaling large scans
before detection is usually the cheapest speed-up available.
`,vo=`---
id: structure-from-motion
title: Structure from Motion
aliases: SfM, structure-from-motion, sparse reconstruction, incremental SfM
summary: Recovering camera poses and 3D scene structure simultaneously from a set of overlapping photos, with nothing but the photos as input.
refs: schonberger2016
---
**Structure from Motion (SfM)** solves for two unknowns at once from overlapping
photographs: the *structure* (where things are in 3D) and the *motion* (where
each camera was and how it was oriented). Neither can be found first — you need
the poses to triangulate points, and points to resect poses — so the whole field
is about bootstrapping out of that circularity and then refining everything
jointly.

WebSfM uses the **incremental** approach, which grows one reconstruction outward
from a carefully chosen seed:

1. **Match** every viable image pair and verify each geometrically with the
   [fundamental matrix](help:fundamental-matrix), producing the
   [match graph](help:match-graph).
2. **Initialise** from one pair chosen for many inliers, wide
   [baseline](help:baseline), and low initial error. The relative pose comes from
   the [essential matrix](help:essential-matrix), the first
   [tie points](help:tie-point) from [triangulation](help:triangulation).
3. **Register** the next-best image by [PnP resection](help:pnp), triangulate the
   new points it brings, and repeat.
4. **Refine** with [bundle adjustment](help:bundle-adjustment), interleaved
   rather than saved for the end, so drift is corrected before it compounds.
5. **Clean and repeat** — re-triangulate with the improved poses, merge split
   [tracks](help:track), filter high-residual points, and register whatever
   became possible.

![Four panels: the match graph with the initial pair highlighted; the initial pair of cameras with their first triangulated points; a new camera resected against those points, with an arrow looping back to repeat for each image; and the grown block of cameras and points after bundle adjustment.](assets/incremental-sfm.svg)

**The result is scale-free.** Photographs alone cannot tell a model of a quarry
from a model of a sandpit; the reconstruction is correct only up to a similarity
transform (7 degrees of freedom: scale, rotation, translation). Fixing that
requires external information — [GCPs](help:ground-control-point) or imported
camera positions — which is what [georeferencing](help:georeferencing) does.

The output of SfM is the **sparse** reconstruction: posed cameras plus a
scattering of tie points, one per matched feature. It is the input to
[Multi-View Stereo](help:multi-view-stereo), which fills in the pixels between
them.
`,bo=`---
id: tie-point
title: Tie Point
aliases: tie points, sparse point
summary: A 3D point in the sparse cloud, triangulated from the same physical feature seen in two or more images.
---
A **tie point** is a 3D coordinate produced during the sparse phase of
Structure-from-Motion. Its name comes from its role: it "ties" overlapping
images together into one consistent reconstruction.

When the same [Keypoint](help:keypoint) is matched across two or more images, and
the cameras' poses are known, WebSfM triangulates the point's position in 3D
space — the place where the viewing rays from each camera intersect (subject to a
[Cheirality](help:cheirality) check so it lands in front of the cameras). Every
such point observed in several images forms a **track**.

Collectively the tie points make up the **sparse point cloud**, the skeleton of
the scene. They serve two jobs at once: they anchor the relative geometry of the
cameras, and, together with the observations feeding them, they let
[Bundle Adjustment](help:bundle-adjustment) jointly refine the poses, the 3D
structure, and the [Camera Intrinsics](help:camera-intrinsics) by minimising
[Reprojection Error](help:reprojection-error). They are also the seed that
[Multi-View Stereo](help:multi-view-stereo) later densifies.
`,wo=`---
id: track
title: Track
aliases: tracks, feature track, track length
summary: A set of keypoint observations across multiple images that all correspond to the same 3D tie point.
---
A **track** is the chain of observations of one physical feature across the
image set: keypoint 412 in photo A is matched to keypoint 87 in photo B, which is
matched to keypoint 233 in photo C, and so the three are transitively the *same*
world point. Pairwise matching only ever produces two-image links; assembling
them into tracks is what turns a pile of pairs into one reconstruction.

Each track triangulates to exactly one [Tie Point](help:tie-point), and every
observation in the track contributes one
[reprojection error](help:reprojection-error) residual to
[bundle adjustment](help:bundle-adjustment). So **track length — the number of
images an observation chain spans — is the single best proxy for point quality**.
A 2-image track is the minimum that can be triangulated at all and is exactly as
trustworthy as the weaker of its two matches; a 6-image track is over-determined,
heavily constrained, and pins the cameras that see it.

![One world point seen by four cameras, its keypoint in each image marked, consecutive keypoints linked by pairwise matches, and the chain bracketed as one track of length 4.](assets/track.svg)

Tracks fail in two characteristic ways, and WebSfM repairs both:

- **Split tracks** — the same feature ends up as two tie points. A long track is
  triangulated in pieces as its photos are added, and a piece placed while the
  model was still settling may not line up with the rest. Each piece has part of
  the support, and the photos on either side are no longer tied together through
  it. Merge passes rejoin them while photos are added, after the first bundle
  adjustment, and again before each final filter pass, once the model is solved.
- **Corrupt tracks** — a single bad match welds two *different* world points into
  one chain, so the triangulation lands between them and pulls on every camera
  involved. These show up as large residuals and are removed by the track filter.

The track-length histogram in the Quality Report is the fastest read on a
reconstruction's health: a distribution dominated by length-2 tracks means the
[match graph](help:match-graph) is thin and the result is fragile, however good
the average reprojection error looks.
`,yo=`---
id: depth-map
title: Depth Map
aliases: depth maps, depthmap, depthmaps
summary: A per-pixel array of scene depths for one image, produced by dense stereo before fusion into a point cloud.
refs: cigolle2014
---
A **depth map** is one image's worth of geometry: an array the same size as the
photo, where each cell holds the distance from that camera to the surface seen
through that pixel. It is the natural output of dense stereo, because depth is
estimated *in the frame of one image at a time* — a per-pixel range image rather
than a cloud.

WebSfM computes one per image with [PatchMatch](help:patchmatch), and stores
alongside the depth two companion planes that later stages depend on: a **cost**
plane (how well the winning depth's patch matched the source views, the
[photometric consistency](help:photometric-consistency) score) and a **normal**
plane (the orientation of the small surface patch that won at that pixel). The
normals are reused later as the input to meshing, so they are not a debug
by-product. They are kept in a compact form, two 16-bit numbers per pixel (an
octahedral encoding), which holds each normal to well under a hundredth of a
degree in a third of the space.

![A photo of a box on textured ground beside its depth map, near yellow to far blue on a log scale, one pixel circled on the box in both. Below, a side view of that pixel's ray from the camera to the box face: its length, 6.5 m, is the stored depth, and an arrow at the hit point shows the surface normal.](assets/depth-map.svg)

**Depth maps are cleaned before they are used.** Three passes run in order: a
median/speckle filter that removes isolated wrong depths within one map; a
**cross-view consistency** pass that reprojects each pixel through a neighbouring
view's own depth and back, keeping only pixels several views independently agree
on (a view only votes if it sees the point from a few degrees apart: one standing next
to the reference would agree with any depth); and finally fusion. That middle pass is the only stage that can remove sky
and vegetation, because both correlate well photometrically — a textured bush
matches itself, and smooth sky matches at *any* depth — and give themselves away
only by disagreeing between views.

Fusion then merges the surviving pixels from every map into one dense
[point cloud](help:point-cloud), collapsing the near-coincident copies of each
surface that k overlapping views produce.

Depth maps are the one product WebSfM **persists rather than recomputes**, since
a map costs minutes per image to build. They are stored per image and loaded
lazily on first use, and they are stamped with the sparse cloud they were
computed against: re-running the reconstruction moves the cameras, so the stored
depths no longer describe the same frame and the whole set is discarded.
Orthophoto generation reuses them a second time, as a z-buffer for deciding which
surface is visible in each direction.
`,xo=`---
id: geometric-consistency
title: Geometric Consistency
aliases: cross-view consistency, cross-view geometric consistency, cross-view check, geometric consistency filter, forward-backward reprojection
summary: The check that other views confirm a pixel's depth. Project the pixel into a neighbour, read that view's own depth, project back, and see whether you land where you started.
refs: schonberger2016b
---
A depth that only one image believes is a guess. **Geometric consistency** asks the
other cameras to confirm it. It does not compare colours, which
[photometric consistency](help:photometric-consistency) already did. It compares
*geometry*: does each view's own [depth map](help:depth-map) put the surface in the
same place?

The test is a round trip. Take a pixel of the reference image and its depth:

1. Unproject it to the 3D point that depth implies.
2. Project that point into a neighbouring view and read the neighbour's *own* depth
   at the pixel it lands on.
3. Unproject the neighbour's depth to 3D and project that point back into the
   reference image.

If both depth maps describe the same surface, the trip ends within a pixel or so of
where it started (a small forward-backward reprojection error). If the neighbour is
looking at something else there, such as an occluder or noise, it ends far away and
that view does not vouch for the pixel. A pixel is kept only when enough views vouch
for it independently.

![A reference and a neighbouring camera above the ground, twice. Left, a surface pixel: its depth gives a surface point, the neighbour's own depth finds the same point, and projecting it back lands where the trip started. Right, a sky pixel: its depth is a guess in the air, the neighbour's own depth along that ray is somewhere else, and the trip back ends far from the starting pixel.](assets/geometric-consistency.svg)

This is the filter that removes sky and vegetation. Both score well photometrically:
a bush matches itself because it is genuinely textured, and smooth sky matches at
any depth. They give themselves away only because different views disagree about
where they are. One caveat: a view taken from almost the same spot looks along
almost the same ray, so it agrees with *any* depth on that ray. Only views that see
the point from at least a minimum angle apart may vote.

WebSfM applies the check twice. In [Depth Maps](guide:depth-maps) it runs as its own
pass once every map exists: a view agrees when the round trip closes within 1 px, a
pixel needs 2 agreeing views on an aerial project (1 where only two photos see the
ground, so there is no second view to ask), and a view only counts at 3° of parallax or
more.
Rejected pixels are erased from the stored maps themselves, so the orthophoto, which
reuses the depth maps for visibility, is cleaned as well. The log's "Depth filter"
lines say how many pixels failed for disagreement and how many for too little
parallax. [Fusion](guide:dense-cloud) checks agreement again as it merges the maps:
a sample is kept when enough maps agree on its depth within the depth agreement
tolerance (1 % of the depth by default), seen from at least 2° apart.
`,ko=`---
id: multi-view-stereo
title: Multi-View Stereo
aliases: MVS, dense reconstruction, densification
summary: Estimating depth for nearly every pixel across overlapping views to turn a sparse reconstruction into a dense point cloud.
refs: schonberger2016b, galliani2015
---
**Multi-View Stereo (MVS)** is the stage that turns the sparse skeleton of a
reconstruction into dense geometry. Where standard SfM only recovers 3D
coordinates for distinct [Tie Points](help:tie-point), MVS reuses the solved
camera poses and [Camera Intrinsics](help:camera-intrinsics) to estimate depth
for *nearly every pixel* in the source images.

WebSfM does this in two stages. First it builds a **depth map** per image with a
PatchMatch search: each pixel proposes a small oriented surface patch, the patch
is projected into neighbouring views, and the depth whose patch best matches
across those views is kept — good guesses propagate to their neighbours over
several sweeps. Second, the per-image depth maps are **fused** into a single
point cloud, keeping only depths that several views agree on so noise and
occlusions are culled.

![Four panels: posed cameras over a sparse cloud; one image's depth map, near yellow to far blue; the per-view depth maps of three cameras as overlapping surface lines, with red crosses where views disagree; and the fused dense cloud along the surface.](assets/mvs-pipeline.svg)

The result is a dense 3D [point cloud](help:point-cloud) — the raw material for the survey products:
the [Digital Elevation Model](help:digital-elevation-model) (terrain height) and
the [Orthophoto](help:orthophoto) (map-accurate imagery). Its quality depends
directly on correct intrinsics: an inaccurate focal length bends the recovered
surface.
`,So=`---
id: patchmatch
title: PatchMatch
aliases: patch match, patchmatch stereo, slanted plane
summary: The dense-stereo search that guesses a small oriented surface patch per pixel, then lets good guesses spread to their neighbours instead of testing every depth.
refs: bleyer2011, galliani2015, schonberger2016b, xu2019, xu2020
---
**PatchMatch** is how WebSfM builds a [depth map](help:depth-map) without
exhaustively testing every possible depth at every pixel. It rests on one
observation: surfaces are mostly continuous, so a depth that works well at one
pixel almost certainly works well next door. Rather than searching, it
*propagates*.

Each pixel holds a hypothesis — not just a depth, but a small **slanted plane**:
a depth plus a surface normal. That extra orientation is what makes the method
work on real terrain. A fronto-parallel patch assumes the surface faces the
camera squarely, which is wrong for any slope and gets worse the wider the
[baseline](help:baseline); the slanted plane instead induces a proper homography
that warps the patch correctly into each source view before comparison.

The algorithm alternates three steps over several sweeps, on an image pyramid
from coarse to fine:

1. **Initialise** every pixel with a random plane.
2. **Propagate** — offer each pixel its neighbours' planes as candidates.
   Crucially, a neighbour's *plane* is intersected with this pixel's own viewing
   ray to get the candidate depth; copying the neighbour's raw depth instead
   assumes a fronto-parallel world and produces the characteristic "freckled"
   depth map.
3. **Refine** — perturb the current plane by a decaying random amount, keeping
   any improvement.

![Left, a pixel grid in a red and black checkerboard; one red pixel takes the planes of its four black neighbours as candidates. Right, a side view: the neighbour's slanted plane met by this pixel's own ray gives the right depth on the surface, while copying the neighbour's depth, a plane facing the camera, gives a wrong point off the surface.](assets/patchmatch.svg)

Candidates are scored by [photometric consistency](help:photometric-consistency)
against several neighbouring views, keeping the best-K sources so that a surface
occluded in one view is not condemned by it.

WebSfM implements the same kernel three times — in Rust/WASM on the CPU, in WGSL
on the GPU, and in JavaScript as the reference — and they must agree: the GPU
path is roughly a thousand times faster per image, so it is validated against the
CPU result on the first image of every run before being trusted for the rest.
The GPU version sweeps in a red-black checkerboard pattern so that propagation
can run in parallel without neighbouring pixels updating each other mid-pass.
`,Ao=`---
id: photometric-consistency
title: Photometric Consistency
aliases: NCC, ZNCC, matching cost, photo-consistency, photometric cost
summary: How well a candidate surface patch, warped into neighbouring views, actually looks the same in all of them — the score dense stereo optimises.
refs: schonberger2016b
---
**Photometric consistency** is the test at the heart of dense stereo. A candidate
depth at a pixel implies a small surface patch in 3D; warp that patch into each
neighbouring view through the [camera poses](help:camera-pose) and compare it to
what is actually there. If the depth is right, the patches look the same. If it
is wrong, they do not.

The comparison uses **ZNCC** — zero-mean normalised cross-correlation — over a
small window (WebSfM caps the half-window at 5, so 11×11 pixels). Subtracting
each window's mean and normalising by its standard deviation makes the score
invariant to brightness and contrast differences between the two photos, which
matter a great deal across a flight line where exposure and viewing angle both
change. The result runs from +1 (identical) to −1, and it is converted to a cost
that [PatchMatch](help:patchmatch) minimises.

The window is **bilaterally weighted**, as in COLMAP: a pixel counts less the further it
is from the window's centre and the more its grey value differs from the centre pixel's.
At the edge of an object, the other side of the edge usually has another colour, so it
barely counts and does not drag the depth across the edge.

![Left, a reference camera's ray with three candidate depths d1, d2, d3, each seen by two source cameras, and under them the reference window beside the windows each candidate brings from the sources: only d2's match it. Right, cost against candidate depth: the textured surface's curve has one sharp minimum at d2, the textureless surface's curve stays flat with no depth standing out.](assets/photometric-cost.svg)

**Its blind spots define the rest of the pipeline.** ZNCC has nothing to say
about three common cases:

- **Textureless surfaces** — fresh snow, water, a blank wall. Every depth
  correlates about equally well, so the cost curve is flat and the winning depth
  is noise.
- **Repetitive texture** — the cost curve has several equally deep minima and the
  algorithm picks one arbitrarily.
- **Sky and vegetation** — the trap, because these score *well*. Smooth sky
  correlates strongly at literally any depth, and a bush is genuinely
  well-textured. No cost threshold can reject them.

This is why a low matching cost is necessary but never sufficient, and why the
cost gate is followed by **cross-view geometric consistency**: a pixel must
unproject, reproject through a neighbour's *own* depth, and come home to within a
few pixels, in several views independently. Sky and vegetation fail that test
because different views disagree about where they are — which is the only signal
that separates them from real surface.
`,To=`---
id: point-cloud
title: Point Cloud
aliases: point clouds, dense cloud, dense point cloud, sparse cloud, sparse point cloud
summary: A set of 3D points with colours and often normals — the common currency between the reconstruction stages and the usual delivery format.
---
A **point cloud** is the simplest useful 3D representation: a list of points,
each with a position, usually a colour, sometimes a normal. It has no surface, no
topology, no notion of what is connected to what — which is exactly why it is a
good intermediate. WebSfM produces two kinds, and they differ in more than
density.

**Sparse cloud.** The output of
[Structure from Motion](help:structure-from-motion): thousands to a few hundred
thousand [tie points](help:tie-point), one per matched feature. Each point
carries its [track](help:track) — the list of images that observed it and the
pixel in each — which is what makes it a *model* rather than a picture. Those
observations are what [bundle adjustment](help:bundle-adjustment) optimises, what
[GCP](help:ground-control-point) residuals are computed against, and what the
quality report analyses. Points only appear where features could be matched, so
a snowfield is nearly empty and a rock outcrop is dense.

**Dense cloud.** The output of [Multi-View Stereo](help:multi-view-stereo):
millions to tens of millions of points, fused from the per-image
[depth maps](help:depth-map), with per-point normals inherited from the
PatchMatch planes. It has no per-point tracks — it is geometry, not a model —
and it is stored as flat typed arrays rather than point objects, because
materialising thirty million objects is the difference between working and
running out of memory.

![The same terrain with a building from the same viewpoint. Left, the sparse cloud: scattered tie points, one of them with its track drawn to the three images that saw it. Right, the dense cloud: a point for nearly every pixel, the building and the ground's texture visible.](assets/sparse-vs-dense.svg)

Fusion needs one more step than "keep everything". A surface seen by $k$ cameras
produces $k$ near-coincident copies of itself — a shell — so kept pixels are
accumulated into world-space voxel cells and averaged to one point per cell. The
cell size is chosen at the median [GSD](help:ground-sample-distance), so that one
ground pixel becomes roughly one point. Before that, a kept pixel can be moved to the
mean depth of the views that agree with it, so each map's noise averages out
(Build Dense Cloud ▸ Point position). **That cell size sets the finest
spacing the cloud can have.** Sampling fewer input pixels (a larger sample step)
does not change the cell, but it leaves more cells empty, so the cloud is thinner
as well as faster to build: a step of 2 reads a quarter of the pixels.

Clouds can also be **imported** (PLY, LAS, XYZ) as reference data — lidar, or an
earlier survey. Imported clouds land verbatim in the current frame with no
reprojection, and the pipeline never overwrites them. The dense cloud is the
input to [meshing](help:mesh), the [DEM](help:digital-elevation-model), and the
[orthophoto](help:orthophoto).
`,Mo=`---
id: statistical-outlier-removal
title: Statistical Outlier Removal
aliases: SOR, statistical outliers, statistical outlier filter, remove outliers
summary: Drops points whose mean distance to their nearest neighbours is unusually large for this cloud. These are the floating specks fusion leaves around a surface.
refs: rusu2008
---
A dense [point cloud](help:point-cloud) nearly always carries a thin haze of
**flyers**: single points floating in front of or behind the surface, left by depth
estimates that slipped through every earlier filter. A real surface point sits in a
crowd of neighbours and a flyer does not. **Statistical outlier removal** turns that
difference into a test:

1. For every point, compute the mean distance $\\bar d_i$ to its $k$ nearest
   neighbours.
2. Over the whole cloud, compute the mean $\\mu$ and standard deviation $\\sigma$ of
   those values.
3. Drop every point that is unusually lonely:

$$\\bar d_i > \\mu + \\alpha\\,\\sigma$$

The ratio $\\alpha$ sets how aggressive it is: lower removes more. Because the
threshold comes from the cloud's own statistics, it adapts to the point spacing and
no distance has to be typed in.

![A surface profile of points with a few flyers above it, the 6-neighbour circle of one surface point (small) and one flyer (large), and a histogram of mean neighbour distances where the flyers fall right of the μ + 1.5 σ cut.](assets/statistical-outlier-removal.svg)

It has two blind spots. It assumes roughly even density, so where density varies a
lot, genuine but sparsely sampled surface (the far edge of a scan) can go first. And
a dense *cluster* of wrong points, such as a ghost surface, passes, because each of
its points has close neighbours. Isolated-cluster removal targets the second case;
systematic errors are better fixed upstream, in the depth maps, masks or photos.

In WebSfM it is **Tools ▸ Point Cloud ▸ Remove outliers**, or the **Statistical
outliers** step of **Filter** (12 neighbours, ratio 1.5 by default). A point with no
neighbour at all is dropped outright. In a Filter chain it runs last, after the
range, voxel and isolated-cluster steps, so the neighbour search runs on the
smallest cloud. The result is a new cloud; the source is left untouched. See
[Point Cloud Tools](guide:point-cloud-tools).
`,_o=`---
id: surface-normal
title: Surface Normal
aliases: surface normals, normals, point normals, vertex normals, normal estimation, estimate normals
summary: The direction perpendicular to a surface at a point, i.e. which way the surface faces. Meshing, point-to-plane ICP, signed distances and shading all depend on it.
---
A **surface normal** is a unit vector at right angles to the surface at a point:
the direction the surface faces. A point on a floor has a normal pointing up, a
point on a wall one pointing out of the wall. It is the cheapest description of
local shape beyond position, and several later steps cannot work without it:

- [Poisson meshing](help:mesh) reads the normals as the gradient of an
  inside/outside function. Without normals there is no mesh.
- [ICP](help:icp) in point-to-plane mode measures misalignment along the
  reference's normals.
- A signed [cloud-to-cloud distance](help:cloud-distance) needs a normal to tell
  above from below.
- The 3D view shades a mesh by how its normals face the light.

**An axis, then a side.** A point on its own has no orientation, so a normal is
estimated from the point's neighbours: fit a plane through its k nearest points, and
the normal is the direction in which that neighbourhood is thinnest (the
eigenvector of the smallest eigenvalue of their covariance, a principal component
analysis). That fixes the *axis* but not the *side*. A plane has two faces, and the
fit cannot tell which one is outward. The side has to come from outside knowledge,
such as where the camera that saw the point was standing.

![Points sampled along a curved surface; one point's 7 nearest neighbours circled, the tangent plane fitted through them, and the normal drawn toward the camera that saw the point, the opposite sign dashed.](assets/surface-normal.svg)

A dense cloud computed in WebSfM gets its normals for free: [PatchMatch](help:patchmatch)
fits a small tilted plane at every [depth map](help:depth-map) pixel, fusion keeps
that plane's normal, and it faces the camera that saw it by construction. An
imported cloud usually arrives without normals, which is what **Tools ▸ Point Cloud
▸ Estimate normals** is for. It fits the plane over the 16 nearest neighbours by
default (more is smoother, fewer keeps sharp edges) and then turns each normal to a
reference: **towards the nearest camera** (right for walls and overhangs, and the
automatic choice for a computed cloud), **upwards** (+Z, right for terrain seen from
above, and the automatic choice for an imported cloud), or the side the cloud's
existing normals already face. The side is never propagated from neighbour to
neighbour, because one wrong step would flip a whole region. A mesh's normals follow
from its triangles: each face faces the side its corner order winds around, and a
vertex normal is the area-weighted average of the faces around it. See
[Point Cloud Tools](guide:point-cloud-tools).
`,zo=`---
id: accuracy-class
title: Accuracy Class (ASPRS)
aliases: accuracy class, ASPRS, RMSE_H, RMSE_V, positional accuracy class
summary: The RMSE a survey delivery is stated against at independent checkpoints, after the ASPRS Positional Accuracy Standards (Edition 2, 2023).
refs: asprs2023
---
The **ASPRS Positional Accuracy Standards** (Edition 2, 2023) state a data set's accuracy
as an RMSE at independent checkpoints: **RMSE_H** horizontally, from the east and north
RMSE, and **RMSE_V** vertically. A data set meets an **accuracy class** of, say, 5 cm when
its RMSE is 5 cm or less; the class is whatever the project asks for.

Edition 2 counts the checkpoints' own survey error into the result: the fit to the
checkpoints and the checkpoints' accuracy combine as √(RMSE₁² + RMSE₂²), so a 1 cm fit
to checkpoints surveyed at 2 cm is a 2.2 cm product. It asks for at least **30
checkpoints**, surveyed about twice as accurately as the product, a mean error well under
the RMSE (no systematic shift left), and treats a residual over three times the RMSE as a
blunder to explain.

WebSfM reports these figures in the Quality Report for the GCPs marked as checkpoints,
using their declared accuracies as the survey error. The first set describes the adjusted
block. When there is a DEM, a second set tests the DEM itself at the same checkpoints,
its height there against the surveyed one: the standard's **non-vegetated vertical
accuracy (NVA)**, which assumes checkpoints on open ground. The orthophoto's horizontal
accuracy is not tested yet.
`,Eo=`---
id: apriltag
title: AprilTag
aliases: AprilTag, AprilTags, tag36h11, coded target, coded targets
summary: A printed square of black and white cells that carries a number, so software finds it and knows which one it is without help.
refs: olson2011, wang2016
---
An **AprilTag** is a square target: a black ring around a 6 × 6 grid of black and white
cells, inside a white border. The cells spell a code word from a fixed family; in
**tag36h11** 587 code words differ from each other in at least 11 of their 36 cells, so a
reading with a few wrong cells, from blur, glare or a speck of dirt, still gives the
right number, and a random pattern is almost never taken for a tag.

Used as a [GCP](help:ground-control-point) target, a tag needs no model to be found: the
detector looks for dark squares in the whole photo, fits their edges to a fraction of a
pixel and reads the cells through the square's perspective. Its centre is where the
two diagonals cross, the point to survey. Metashape's coded targets and ArUco markers
are the same idea with other code families.
`,Do=`---
id: aruco-marker
title: ArUco Marker
aliases: ArUco, ArUco marker, ArUco markers, ArUco dictionary
summary: A printed square of black and white cells from one of OpenCV's dictionaries; like an AprilTag, it carries a number that software reads without help.
refs: garridojurado2014
---
An **ArUco marker** is a black square, one cell wide, around a grid of 4 × 4, 5 × 5 or
6 × 6 black and white cells, printed with white around it. The cells spell one code word
of a **dictionary**; OpenCV names them by grid and size, DICT_4X4_50 to DICT_6X6_1000,
and the smaller dictionaries are the first 50, 100 or 250 words of the 1,000. The fewer
words and the more cells, the more cells two words differ in: DICT_6X6_250 by at least
11, so up to 5 misread cells are corrected; DICT_4X4_1000 by only 2, so nothing is.

It is found and read like an [AprilTag](help:apriltag), the same idea with another code
family: its centre, where the diagonals of the black square cross, is the point to
survey.
`,Co=`---
id: atmospheric-refraction
title: Atmospheric Refraction
aliases: atmospheric refraction, refraction correction, photogrammetric refraction
summary: Rays from the ground bend on their way up through thinning air, so a camera high above the ground sees every point slightly farther from the vertical than it is.
refs: edlen1966
---
Air is densest at the ground and thins with height, and light bends where the density
changes. A ray from a ground point to a camera high above it curves slightly, so the
camera records the point a little farther from the vertical than the straight line to
it. Near the vertical the bend grows with the tangent of the ray's angle from the
vertical; toward the horizon it grows faster still, because the layers of air curve
with the Earth.

From an aircraft a few kilometres up the bend is a few micrometres on the film of a
vertical photo, and many times more at the far edge of an oblique one. Uncorrected, a
known lens cannot take it up, and the block bends away from its control. From a drone a
few hundred metres up it is far too small to matter.

WebSfM corrects it per photo, once [ground control points](help:ground-control-point) or
camera positions place the model: each photo's height above the ground it sees and its
vertical give the bend of every ray, traced through a standard atmosphere. The
correction is removed from the tie points with the [lens distortion](help:lens-distortion)
and applied again wherever the photo is read, so depth maps, orthophotos and textures
match the cameras.
`,Ro=`---
id: coordinate-reference-system
title: Coordinate Reference System
aliases: CRS, coordinate reference systems, map projection, EPSG, projected CRS
summary: The definition that gives coordinates meaning — which model of the Earth they refer to and how it was flattened onto a plane.
---
A **Coordinate Reference System (CRS)** states what a triple of numbers actually
means. Without it, \`(-2416731, 1338452, 87.4)\` is not a location. A CRS names the
model of the Earth (the datum), the units, and — for a *projected* CRS — the
mathematical recipe that flattens the curved surface onto a plane.

The distinction that matters in practice:

- **Geographic** (e.g. EPSG:4326, WGS84 lat/lon) — angles on an ellipsoid.
  Degrees are not a length: one degree of longitude is ~111 km at the equator and
  a few hundred metres near the poles. Reconstruction math needs metres, so this
  is a poor working CRS.
- **Projected** (e.g. a UTM zone, or EPSG:3031 Antarctic Polar Stereographic) —
  metres on a plane, with a bounded, known distortion inside its area of use.

Every WebSfM project has one **working CRS**, and everything positional —
[GCPs](help:ground-control-point), imported [camera poses](help:camera-pose),
footprints, and the [georeferenced](help:georeferencing) products — lives in it.
Changing it reprojects all of them together rather than reinterpreting the
numbers in place. A DEM or orthophoto can also be exported as a reprojected copy in
another CRS, while the project stays in its working CRS.

![Antarctica in UTM zone 21S and in EPSG:3031 polar stereographic, both shaded by scale error. In UTM the error is small only along the zone's meridian and grows toward the far coasts, and a dashed circle marks where UTM ends at 80° S; in polar stereographic the error stays within a few percent over the whole continent.](assets/crs-polar.svg)

**Polar work is the reason this is first-class here.** UTM zones converge and
become unusable near the poles, and a default assumption of "WGS84 or UTM"
silently breaks Antarctic projects. WebSfM takes an arbitrary proj4 or EPSG
definition instead of a fixed list.

**Two kinds are refused.** A CRS whose datum shift needs a grid file WebSfM does
not have would turn every coordinate into nothing. A CRS whose axes point west and
south (the South African Lo zones, S-JTSK in its original Krovak form) would come
out mirrored, since WebSfM works in east and north: use the same system in east and
north instead (S-JTSK / Krovak East North, EPSG:5514), or the area's UTM zone.

**Vertical is a separate question from horizontal.** A height is only meaningful
relative to a stated [vertical datum](help:vertical-datum) — an ellipsoid, or a geoid
model — and the two can differ by tens of metres. Imported reference elevation data therefore
carries its vertical datum and its declared vertical accuracy, and WebSfM refuses
to fill a GCP's \`z\` from a raster that declares no vertical accuracy: an
undocumented height would enter the bundle adjustment anchor claiming
survey-grade authority it does not have.

Imported reference rasters keep **their own** native CRS rather than being warped
at import; sampling reprojects the query into the raster's frame instead. Warping
a multi-hundred-megabyte elevation tile would cost minutes, resample the data
once, and have to be redone on every CRS change.
`,$o=`---
id: copernicus-dem
title: Copernicus DEM
aliases: Copernicus DEM, GLO-30, TanDEM-X
summary: The free global 30 m elevation model made from the TanDEM-X radar mission; a reference DEM anywhere on land.
---
The **Copernicus DEM** (GLO-30) is a global elevation model at 1 arc-second, about 30 m,
made from the German **TanDEM-X** radar satellites' DEM (2011–2015), with water flattened
and gaps filled. Its heights are above the EGM2008 geoid
([vertical datum](help:vertical-datum)). TanDEM-X itself needs a registration with DLR;
the Copernicus DEM is free for anyone.

Co-register DEM can fetch it over your DEM (**Copernicus DEM (30 m)**) and use it as the
reference: WebSfM reads only the tiles' part it needs, declares the datum, and the
accuracy the product states (under 6 m horizontally and 4 m vertically at 90 %, so
σ 2.8 m and 2.4 m).

How far to trust it: it is a surface model, so canopy and buildings are in it. The
radar reaches a few metres into dry snow and firn, and the data is from 2011–2015, so
glaciers, pits and new construction have changed since. Use a
[stable ground](help:dem-coregistration) layer of rock and roads where you can. It is
coarse next to a lidar survey, but places a DEM within a few metres anywhere on land.
Products made with it must name it: "Contains Copernicus DEM GLO-30 data, © DLR e.V.
and © Airbus Defence and Space GmbH, provided under COPERNICUS by the European Union and
ESA".
`,Io=`---
id: focal-height-correlation
title: Focal–Height Correlation
aliases: focal–height correlation, focal-height correlation, focal length and flying height, focal weakly fixed
summary: Why a flat block of nadir photos flown at one height cannot tell a slightly wrong focal length from a slightly wrong ground height, even with RTK camera positions.
refs: benassi2017
---
Pointed straight down, a camera with a focal length 0.1 % longer, flown 0.1 % higher
above the ground, takes the same photo. When every camera of a block flies at about
one height, the whole block can make that trade: the ground moves up or down by the
same share of the flying height, and no [reprojection error](help:reprojection-error)
changes. This is the classic correlation of the principal distance with the camera
heights in aerial triangulation.

RTK or PPK camera positions fix the cameras, so a focal error left by
[self-calibration](help:self-calibration) lands on the ground's height instead. At
170 m above the ground, 0.01 % of focal is 1.7 cm of height, and a self-calibrated
focal a few hundredths of a percent off is common. The positions only see it through
the cameras' height differences: a block whose camera heights spread by a twentieth of
the flying height or less learns little about the focal from them.

What separates focal and height:

- [ground control points](help:ground-control-point) used as control, which fix the
  ground itself (keep a few as checkpoints to measure the result);
- a second flight at another height, or cross strips flown higher or lower;
- some oblique photos, whose depth changes across the frame;
- a calibration from a block flown with control, held instead of solved (Import ▸
  Calibration, or a sensor's estimated values used for the next run).

WebSfM checks for it after Sparse Model: when survey-grade positions alone held a
nadir block whose focal was self-calibrated, and their heights spread by less than 5 %
of the flying height, the log warns and Quality Report ▸ Calibration shows what the
focal is worth in height.
`,Po=`---
id: gauge-freedom
title: Gauge freedom
aliases: gauge freedoms, datum defect, free-network, up to scale, up-to-scale
summary: The seven degrees of freedom — position, orientation and scale — that images cannot determine, and which therefore have to be fixed by external evidence.
---
**Gauge freedom** is the part of a reconstruction that the photographs cannot
possibly determine. Take a finished model and move it a kilometre north, spin it
about any axis, or make it twice as large while doubling every camera distance:
every image reprojects to *exactly* the same pixels. Nothing in the data can
tell those solutions apart.

There are seven such freedoms — 3 translation, 3 rotation, 1 scale — which
together are a **similarity transform**. Photogrammetry calls the same idea the
*datum defect* of a free network.

![Two cameras and three points drawn translated, rotated and scaled together, each with the same two camera images beneath: identical projections, so the same reprojection error.](assets/gauge-freedom.svg)

Two consequences run through the whole application:

- **A length with no declared datum has no unit.** Until something external is
  supplied, every distance the app can compute is *up to scale*, and is reported
  in "model units" rather than metres. That is a statement about the evidence,
  not a limitation of the arithmetic.
- **Fixing scale afterwards is exact, not an approximation.** Because a
  similarity leaves every reprojection residual unchanged,
  [bundle adjustment](help:bundle-adjustment) is completely blind to it: a
  scale applied after the adjustment produces the *same model* that constraining
  the scale during the adjustment would have produced. This is why a
  [scale bar](help:scale-bar) is fitted post-hoc, and why doing so costs nothing
  in accuracy.

The equivalence stops holding only when two or more constraints **disagree**.
Then a constraint applied inside the adjustment would deform the geometry to
split the difference between them, while a post-hoc fit leaves the shape alone
and reports the disagreement as residuals — which is the more honest answer
while the disagreement is small, and a signal to go and re-measure when it is
not.

The freedoms are removed by external evidence: surveyed
[GCPs](help:ground-control-point) or imported
[camera poses](help:camera-pose) remove all seven at once through
[georeferencing](help:georeferencing); a scale bar removes exactly one of them.
`,Bo=`---
id: geodesic-distance
title: Geodesic Distance
aliases: geodesic distance, geodesic distances, geodesic, geodesics, ellipsoidal distance, ellipsoidal area
summary: The shortest distance between two points over the surface of the Earth's ellipsoid, and the area of a shape on that surface. Ground values that do not depend on a map projection.
refs: vincenty1975, snyder1987
---
A **geodesic** is the shortest path between two points on the surface of the Earth's
ellipsoid (WGS 84, here), and its length is the **geodesic distance**. It is the
distance a surveyor means by "ground distance" at the ellipsoid, before any map
projection stretches or squeezes it.

A distance measured on a map is a grid distance: in a projected
[CRS](help:coordinate-reference-system) it is off from the ground by the projection's
scale factor, and in latitude and longitude it has no linear unit at all. Taking it
on the ellipsoid instead gives the same value whatever the map is drawn in. The same
holds for an area: the **ellipsoidal area** is the area of the shape on the
ellipsoid's surface.

Neither includes relief. They are horizontal values at the ellipsoid, like a
planimetric area: a slope is longer and larger on the ground than its footprint.

In WebSfM, **Tools ▸ Measure ▸ Ruler** and **Area** with **Map** as the Layer measure
this way, so they work over the basemap in any project CRS without a DEM or
orthophoto. Lengths use Vincenty's formulae, areas an equal-area projection of the
ellipsoid centred on the shape. See [Build DEM](guide:dem).
`,qo=`---
id: georeferencing
title: Georeferencing
aliases: georeference, georeferenced, geo-referencing, absolute orientation, similarity transform
summary: Placing the reconstruction into real-world coordinates by fitting the 7-parameter similarity transform that photographs alone cannot determine.
refs: horn1987
---
**Georeferencing** (*absolute orientation* in photogrammetry) moves a
reconstruction from its own arbitrary coordinate frame into real-world
coordinates. It is needed because
[Structure from Motion](help:structure-from-motion) is inherently
**scale-free**: images constrain the shape of a scene but not its size, its
orientation, or where it sits, leaving exactly seven unknowns — 1 scale,
3 rotation, 3 translation.

Seven unknowns means a **similarity transform**, and WebSfM fits it with Horn's
closed-form method over paired points: each pair contributes the same feature's
position in the reconstruction's frame and in the real world. Three
non-collinear pairs are the minimum; more pairs both over-determine the fit and
let the residuals be reported.

![Left, a block of cameras and points in its own model frame with three GCPs numbered 1 to 3. Right, the same block scaled, turned and shifted onto a map grid; dashed lines pair each GCP with its place, green crosses mark the surveyed positions and red arrows the residuals left after the fit.](assets/georeferencing.svg)

The pairs come from either of two sources, and the choice matters:

- **[GCPs](help:ground-control-point)** — surveyed ground points marked in the
  images. Preferred whenever at least three triangulate, because they are
  independent measurements of the *ground*, and their residuals are a genuine
  accuracy statement about the result.
- **Imported [camera poses](help:camera-pose)** — the reconstruction's camera
  centres paired against a flight log or GNSS record. Always available on a
  modern survey, but it measures the aircraft rather than the terrain, and
  inherits the navigation system's accuracy.

A similarity transform can only translate, rotate and scale — it cannot bend.
So georeferencing corrects *placement*, never *shape*: if a reconstruction bows
because the [focal length](help:focal-length) was wrong, the fit will spread that
error across the GCP residuals rather than remove it. Large, systematically
patterned residuals are a message about the reconstruction, not about the fit,
which is why GCPs are also fed into
[bundle adjustment](help:bundle-adjustment) as anchors, where they *can* change
the geometry.

Once fitted, the transform is what lets a [DEM](help:digital-elevation-model) and
[orthophoto](help:orthophoto) be written as georeferenced GeoTIFFs in the
project's [CRS](help:coordinate-reference-system).
`,Oo=`---
id: ground-control-point
title: Ground Control Point
aliases: GCP, GCPs, ground control points, control point, control points
summary: A feature whose real-world coordinates are known from survey, marked by hand in the images to tie the reconstruction to the ground.
---
A **Ground Control Point (GCP)** is a point on the ground whose real-world
coordinates are known independently — from a GNSS survey, a total station, or an
existing map — and which is identifiable in the photos. Marking it in two or more
images gives the reconstruction something it cannot derive from imagery alone: a
link to actual coordinates.

Each GCP carries three things:

- **Surveyed coordinates** $(x, y, z)$ in the project's
  [coordinate reference system](help:coordinate-reference-system), with a
  per-axis accuracy. The accuracy is not decoration — it is the weight the point
  gets, and a GCP claiming an unrealistic accuracy will distort the fit around
  itself. Elevation especially: \`z\` starts as *unmeasured*, not as zero, because
  zero is a perfectly valid sea-level height and must never double as "missing".
- **Observations** — the pixel where the point appears, marked by hand per image,
  each with its own image-space accuracy.
- An **enabled** flag and a **role**. A control point takes part in the fit; a
  checkpoint is left out of it, and its error then measures the model's accuracy.

![Three photos of one surveyed target, its marked pixel circled green in each. Below, rays from three cameras through the marked pixels meet in one triangulated point, beside the surveyed position; the short red line between them is the residual, listed with the survey coordinates in the project CRS.](assets/gcp-marking.svg)

GCPs act at two stages. Their observations are
[triangulated](help:triangulation) into the reconstruction's own frame and paired
against their surveyed positions to fit the
[georeferencing](help:georeferencing) transform. They also enter
[bundle adjustment](help:bundle-adjustment) *directly*, as anchor residuals
pulling specific 3D points toward their surveyed positions — which corrects the
model's shape, not just its placement. A GCP marked in only one photo cannot be
triangulated, so it stays out of the transform fit; in bundle adjustment it still
sits at its surveyed position and pins that photo's ray through the mark.

**Guided marking** makes the manual work tractable. Once cameras are posed, a GCP
already marked in one other image is constrained to an
[epipolar line](help:epipolar-geometry) in every other; marked in two or more, it
is constrained to a single predicted pixel. WebSfM draws those guides while
marking — but they are strictly advisory and there is deliberately **no
snap-to-guide**. A guide comes *from* the reconstruction, so snapping to it would
feed the model's own estimate back in as ground truth. The gap between the guide
and where you actually click is the diagnostic, and it matters most exactly when
the reconstruction is wrong.
`,Lo=`---
id: normalized-residual
title: Normalized Residual
aliases: normalized residuals, normalised residual, normalised residuals, Baarda, leave-one-out, LOO
summary: A point's misfit divided by how large its misfit is expected to be — near 1 is normal, well above 3 points at a bad mark or coordinate.
---
A **normalized residual** divides a point's misfit by the size of misfit its
uncertainty predicts, so points with very different accuracies can be judged on one
scale. A value near **1σ** is what the declared accuracies lead you to expect; above
about **3σ** the point, its coordinates or its image marks deserve a look.

The expected misfit depends on what the point did in the fit:

- A **control** point helped make the [georeference](help:georeferencing), so the fit
  has already moved towards it and its residual is *smaller* than its own accuracy.
  Its residual is divided by its declared covariance **less** what the fit absorbs
  (Baarda's redundancy). With only a few controls this matters: four controls leave
  each one roughly a third less room, and dividing by the full accuracy would make a
  bad control look fine.
- A **checkpoint** took no part in the fit, so its misfit is its own error **plus**
  the fit's uncertainty at that spot; its residual is divided by both together.
- **Leave-one-out (LOO)** refits without one control and predicts it from the others,
  turning that control into a checkpoint for the moment: its declared covariance plus
  the uncertainty of the fit made without it.

All three use the declared [GCP](help:ground-control-point) accuracies as the
truth about the survey: if those are optimistic, every normalized residual reads high.
The uncertainty of the triangulated model point itself is not yet included.
`,Fo=`---
id: reference-dem-hold
title: Reference DEM Hold
aliases: hold to a reference DEM, DEM-constrained bundle adjustment, DEM constraint
summary: Holding the tie points of a bundle adjustment to a reference DEM's heights, so a weakly controlled block cannot bend.
---
A block without good ground control has a weakness: over a nadir block the focal
length and radial [distortion](help:lens-distortion) trade off against the block's
curvature, so [self-calibration](help:self-calibration) can settle on a model that
domes or dishes by metres at the edges with small residuals everywhere. Drone GPS
cannot stop it: the bent block still fits the camera positions within their few
metres of noise.

A **reference DEM hold** adds a weak vertical observation to each tie point over
stable ground in [bundle adjustment](help:bundle-adjustment): "the ground here is at
the reference's height, give or take σ". One point says little, since a global DEM is
metres off locally, but thousands of them average that noise away and leave a strong
pull against a large, smooth bend, which is exactly the error a domed block has. The
local detail stays the photos': a point's image observations outweigh a hint of a
few metres.

The pull is along the vertical only, as a coarse DEM says nothing reliable about
horizontal position. Points far from the DEM's height (a new building, moved ice, a
blunder) are left out, and the hold is rebuilt over two rounds, as a point that moves
sideways meets the DEM elsewhere. GCPs still place the model and the DEM only keeps
its shape. Placed by camera positions alone, the model's height is set between them
and the DEM, each by its accuracy: drone GPS heights a metre off give way to thousands
of held tie points. That needs both heights in one known
[vertical datum](help:vertical-datum); otherwise the DEM holds the shape only.

It is not [DEM co-registration](help:dem-coregistration), which moves a finished DEM
as a whole and cannot take a bend out. Nor does it fix a wrong camera model: the
focal length and distortion must be free to move, as they are in a self-calibrating
run.
`,jo=`---
id: scale-bar
title: Scale bar
aliases: scale bars, known distance, scale constraint, known-distance constraint
summary: A measured real-world distance between two identifiable points, used to give an otherwise up-to-scale reconstruction a metric unit.
---
A **scale bar** is a distance you measured in the real world — a ruler laid in
the scene, the spacing of two survey targets, the known baseline between two
cameras — declared between two points the reconstruction can also find. It is
how a project with no [GCPs](help:ground-control-point) and no
[CRS](help:coordinate-reference-system) gets metres.

It exists because photographs alone cannot see size.
[Structure from Motion](help:structure-from-motion) recovers the *shape* of a
scene and the *relative* positions of the cameras, but a scene twice as large
photographed from twice as far away produces identical images. Scale is one of
the seven quantities the images leave undetermined (see
[gauge freedom](help:gauge-freedom)); one measured distance fixes it.

![A small house photographed from close and a house twice as large photographed from twice as far give the same photo. A measured distance of 2.00 m between two targets on the house fits the small one; on the large one the same targets would be 4.00 m apart.](assets/scale-bar.svg)

**One bar is enough.** With a second bar the two rarely agree exactly, and the
fit becomes a weighted least squares over both: the scale that minimises
\`Σ w·(s·d_model − d_known)²\`. Every bar is then reported with its **residual**
— how far that bar's length ends up from what you entered — including the bars
that defined the fit. A disagreement between two bars is a measurement you want
to see, not one to hide.

Weighting comes from the accuracy you declare with each bar (1σ), as an inverse
variance, so a caliper measurement outranks a tape measure. A bar with no
declared accuracy is weighted equally with the others and labelled as such — it
is never presented as if it carried a surveyed uncertainty.

**Endpoints** come in two kinds:

- A **marker** — a point you mark in two or more images, exactly like a GCP but
  with no surveyed coordinates. Its position is triangulated in the
  reconstruction's own frame.
- A **camera centre** — any registered image. This costs nothing extra, because
  the centre is already part of the solution, so a calibrated rig baseline or a
  surveyed camera pair can scale a project with no marking at all.

Applying a scale never rewrites the point cloud. The factor becomes a property
of the projection frame the products are built in, which is why a re-fit is
cheap and why the depth maps, the recorded reprojection statistics and the
reconstruction's own coordinates all stay exactly as they were.

When a project *is* georeferenced, the [georeference](help:georeferencing)
already carries a scale and defines the unit; the bars are then reported as
independent **checks** against it.
`,No=`---
id: sentinel-2
title: Sentinel-2
aliases: Sentinel-2, Sentinel-2 L2A, Copernicus Sentinel
summary: The European Copernicus satellites that image all land every few days at 10 m; free and open, and one of Find GCPs' references.
---
**Sentinel-2** is a pair of satellites of the European Union's Copernicus programme
that image every land surface, polar ice included, every few days. Its red, green,
blue and near-infrared bands have 10 m pixels. The **L2A** product is corrected for
the atmosphere and cut into 110 km tiles, each in its UTM zone.

Find GCPs can fetch a Sentinel-2 image of the search area as a reference
orthophoto (**Sentinel-2…** beside the reference). The scenes come from the Earth
Search catalogue of the data on AWS Open Data, which needs no account: WebSfM reads
only the window it needs from the three visible bands, and stretches it from the
window's own reflectances, so snow and ice keep their texture where the ready-made
true-colour image turns white.

How far to trust it: a Sentinel-2 image lies within about 11–12.5 m of its true
position 95 % of the time, a σ of about 5 m, and less where ESA has refined it
against its Global Reference Image. With a fraction of a pixel of matching error,
WebSfM declares σ XY 8 m on the fetched image. That is coarser than a drone survey
needs, and enough to place a historical block that has no other control.

Each scene is one day, not a cloud-free mosaic, so the search shows how much cloud
and snow each has. Products made from it must say "Contains modified Copernicus
Sentinel data" and the year.
`,Go=`---
id: vertical-datum
title: Vertical datum
aliases: vertical datum, vertical datums, height datum, geoid, geoid undulation, geoid separation, ellipsoidal height, ellipsoidal heights, orthometric height, orthometric heights, EGM2008, EGM96
summary: What a height is measured from — the WGS 84 ellipsoid or a geoid model. The two differ by up to about 100 m, and by tens of metres over Antarctica.
---
A height means nothing until you know what it is measured from. Two references
are common:

- **Ellipsoidal height** (*h*): above the WGS 84 ellipsoid, the smooth surface GNSS
  works on. RTK and PPK positions, REMA and ArcticDEM are ellipsoidal.
- **Orthometric height** (*H*): above the **geoid**, the surface of equal gravity that
  mean sea level follows. Survey benchmarks and most national maps use it. SRTM uses
  the global geoid model EGM96 and the Copernicus DEM uses EGM2008.

The two differ by the **geoid undulation** *N* at that place: *h = H + N*. *N* runs
from −107 m to +86 m worldwide, and from about −60 m to +20 m over Antarctica.
Mixing the two is a systematic error the size of a building. A whole DEM then
looks uniformly too high or too low, and a fit tilts or rescales to absorb it.

WebSfM converts between ellipsoidal heights, EGM96 and EGM2008 with the NGA
geoid grids it ships: EGM96 at 15′, EGM2008 at 5′. Against the full models that is
good to 5 mm for EGM96, and for EGM2008 to a few millimetres typically and 4 cm in
all but the steepest mountain geoid. A national height system (NAVD88, DHHN2016 …)
or a local datum is recorded but never converted, because its own geoid model is
not built in.

**Camera positions and GCPs together.** A drone's RTK heights are usually
ellipsoidal and surveyed GCPs often orthometric. Held in one bundle adjustment, the
difference would be absorbed by the focal length, and the whole model's relief
scaled with it. So WebSfM converts the camera heights into the GCPs' datum when both
are declared (Import ▸ Camera Poses ▸ Height datum, the GCP table's Height datum)
and convertible. When either is unknown, as with heights read from
EXIF, it compares them: if they disagree by more than their noise, it moves the
camera heights onto the GCPs' by the offset between the two. The GCPs then set the
heights, the cameras' height differences still hold the block, and the log says so.
`,Ho=`---
id: 3d-tiles
title: 3D Tiles
aliases: 3D Tiles, Cesium 3D Tiles, tileset, geometric error, screen-space error
summary: The open format for streaming large 3D models onto a globe: a tree of tiles, each a coarser or finer piece of the model, loaded only where the camera needs it.
---
**3D Tiles** is the Open Geospatial Consortium's format for 3D content on a web globe,
read by CesiumJS, Cesium for Unreal and Unity, ArcGIS, deck.gl and others. A
*tileset* is a \`tileset.json\` describing a tree of *tiles*. Each tile has a bounding
box, optional content (here a glTF model: points or triangles) and children that
describe the same space in more detail.

![A quadtree of terrain tiles in plan view with a camera near one corner: tiles far from the camera stay large, tiles near it are split to finer levels, each drawn tile labelled with its geometric error projected to pixels; a tile splits when that exceeds 16 px.](assets/3d-tiles.svg)

Every tile states its **geometric error**: how far, in metres, drawing this tile
without its children stands from the full detail. The viewer projects that length onto
the screen at the tile's distance, the **screen-space error**, and loads the children
once it exceeds a threshold of a few pixels. Far away a coarse tile is enough; up close
the viewer descends to the finest tiles, but only for the part of the model in view.
So the model opens at once whatever its size, and memory and download follow what is
on screen.

A tile's children either *replace* it (a mesh: a finer surface instead of the coarse
one) or *add* to it (a point cloud: more points between the coarse ones). The tileset's
root carries the transform that places its local coordinates on the Earth
(earth-centred, earth-fixed metres), so the tiles themselves can keep small numbers.

In WebSfM, **Export ▸ 3D Tiles** writes a point cloud from its
[level-of-detail](help:level-of-detail) octree, or a mesh split into tiles and
[decimated](help:mesh-decimation) per level. See
[Export 3D Tiles](guide:export-3d-tiles).
`,Wo=`---
id: cloud-distance
title: Cloud-to-Cloud Distance
aliases: cloud-to-mesh distance, C2C, C2M, signed distance, distance to reference
summary: Each point's distance to a reference cloud or mesh, optionally signed above or below. The standard way to compare two surveys of the same scene.
---
To see what changed between two surveys (erosion, a growing stockpile, progress on a
building site), or how far a reconstruction is from a reference model, give every
point of one cloud its distance to the other and colour the cloud by it. Differences
that are invisible in the raw points stand out at once.

There are two kinds of reference:

- **Cloud-to-cloud (C2C)**: the distance to the *nearest reference point*. It is
  simple, but a cloud is only samples of a surface. Even where the two surfaces
  coincide, a point usually falls between the reference's samples, so the result has
  a floor that grows with the reference's point spacing.
- **Cloud-to-mesh (C2M)**: the exact distance to the *nearest triangle* of a
  [mesh](help:mesh). There is no sampling floor, so a mesh is the better reference
  when you have one.

**Signed or unsigned.** A plain distance says how far, not on which side. A
**signed distance** is positive on the side the reference's
[surface normal](help:surface-normal) points to and negative behind it, which for
terrain means above or below: fill or cut. A mesh always has a side (from the
winding of its triangles); a reference cloud has one only if it carries normals.

**Align first.** The distance measures misalignment as well as real change: a
10 cm shift between two epochs reads as 10 cm of change everywhere. Align the clouds
on parts of the scene that did not change, for example with [ICP](help:icp), before
measuring.

![A reference surface in profile with points of a second epoch above and below it, coloured blue below, white on it and red above. Left, the reference is a sparse cloud and each point's distance runs to the nearest reference point; right, the reference is a mesh and each distance runs straight to the surface.](assets/cloud-distance.svg)

In WebSfM, **Tools ▸ Measure ▸ Distance to reference** measures a dense cloud
against another cloud (exact nearest neighbour) or a mesh (exact point-to-triangle).
The result is a new copy of the cloud carrying a \`distance\` attribute, coloured
blue → white → red around zero. Points beyond **Ignore beyond** get no value and show
grey. The distance is saved with the project, can be recoloured in the symbology
dialog, and is written to PLY and LAS exports as a scalar field. See
[Point Cloud Tools](guide:point-cloud-tools).
`,Vo=`---
id: cloud-optimized-geotiff
title: Cloud-Optimized GeoTIFF
aliases: COG, COGs, cloud optimized GeoTIFF, overviews, raster pyramid
summary: A GeoTIFF laid out in tiles with reduced-resolution overviews, so a viewer reads only the part and zoom level it needs instead of the whole file.
---
A plain GeoTIFF stores an image as rows at one resolution. To show a zoomed-out
view of a 30,000-pixel orthophoto, a reader has to decode all of it. A
**Cloud-Optimized GeoTIFF (COG)** is still an ordinary GeoTIFF that any GIS opens,
but it is arranged for partial reads:

- **Tiles.** The image is cut into square blocks (a few hundred pixels a side), each
  compressed on its own, so a view needs only the tiles it covers.
- **Overviews.** The file also holds copies at half, a quarter, an eighth of the
  resolution, down to about one tile: a **raster pyramid**. A zoomed-out view reads a
  small overview instead of the full image.
- **Layout.** The index of where every tile lives comes first in the file, and the
  overviews come before the full-resolution tiles. A reader that fetches the first
  few kilobytes knows where everything is. Over the web, with HTTP range requests,
  that is what makes it "cloud optimized"; on a local disk it is what keeps panning
  smooth.

![Three levels of a cloud-optimized GeoTIFF, each half the size of the one below and cut into equal tiles; zoomed in, a view reads the four full-resolution tiles under it; zoomed out, the four small tiles of the coarsest level.](assets/cog-pyramid.svg)

WebSfM stores every computed orthophoto as a COG (tiled, with overviews and DEFLATE
compression), written block by block as it is built. The orthophoto's tab and the
map draw it at the resolution the view needs, and the **COG** export is simply the
stored file. A DEM can be exported as a COG too. Overviews are made by averaging
each 2×2 block and skipping nodata, rather than keeping every second pixel, which on
a noisy DEM would read as noise rather than terrain. An imported reference raster
gets a tiled copy with overviews prepared in the background and saved with the
project. See [Build Orthophoto](guide:orthophoto).
`,Uo=`---
id: contour-lines
title: Contour Lines
aliases: contour line, contours, contour interval, index contour, index contours, isolines, marching squares
summary: Lines joining points of equal height, traced from the DEM at a fixed vertical interval. The classic way to draw relief on a flat map.
---
A **contour line** joins every point at one elevation. A set of them at a regular
**contour interval** (every metre, every 5 m) draws the shape of the terrain on a
flat map: lines close together mean steep ground, wide spacing gentle ground, and a
closed ring a hilltop or a hollow. Every few lines one is an **index contour**, drawn
heavier and labelled, so heights can be read off at a glance.

From a [DEM](help:digital-elevation-model) the lines are traced with **marching
squares**. Take each square of four neighbouring cell centres. Where a contour level
lies between the heights of two corners, the line crosses that edge, at the point
found by interpolating linearly between them. Joining the crossings square by square
gives the lines. A square whose diagonal corners are above the level and the other
two below (a saddle) could be read two ways; the square's mean height decides, so
lines of one level never cross.

![A 6 by 5 grid of heights at cell centres with the 10.5 level traced through the squares by interpolated edge crossings; one saddle square outlined, its centre mean 11 choosing the solid reading over the dashed one.](assets/contour-lines.svg)

Contours inherit the DEM's quality. A spike or a pit becomes a tight ring, noise
becomes wiggles, and a gap that was interpolated over gets lines through surface
nobody measured.

In WebSfM, **Tools ▸ Products ▸ Contours** traces levels at multiples of the
interval, in the DEM's vertical unit; an interval of 0 picks a round one (1, 2 or 5
times a power of ten) that gives about 25 levels. No line enters a square with a
nodata corner, so lines stop at holes and stay open rather than bridging them.
**Smoothing** passes (a moving average along each line) round off the corners of the
grid crossings; strong smoothing pulls closed rings slightly inwards, and 0 keeps the
exact crossings. Lines shorter than a set length can be dropped. The result goes on
the 2D map as a line layer, and downloads as GeoJSON, each line carrying its elevation
and an index flag, or as DXF for CAD, with index contours on their own layer. The DEM itself is not changed. See
[Build DEM](guide:dem).
`,Xo=`---
id: copc
title: COPC (Cloud Optimized Point Cloud)
aliases: COPC, Cloud Optimized Point Cloud, .copc.laz
summary: A LAZ file whose points are stored as a level-of-detail octree, so a viewer reads only the parts and the detail it needs instead of the whole file.
---
A plain LAS or LAZ file stores its points in whatever order the scanner or the
software wrote them. To show an overview of a 200-million-point survey, a reader has
to decode all of it. A **COPC** file (\`.copc.laz\`) is still an ordinary LAZ 1.4 file
that any LAS reader opens, but its points are arranged for partial reads:

- **An octree.** The points are sorted into the nodes of a
  [level-of-detail](help:level-of-detail) octree: the top node holds a thin, even
  sample of the whole cloud, and each level below doubles the detail. Every point is in
  exactly one node.
- **One chunk per node.** Every node is compressed on its own, so a view decodes only
  the nodes it shows.
- **A hierarchy.** An index records where every node is in the file and how many
  points it holds. A large file splits it into pages, read as the view goes deeper.

Over the web, with HTTP range requests, that is what makes it "cloud optimized"; on a
local disk it means a huge survey opens without being read.

WebSfM reads an imported COPC file **in place**: the file is copied into the project
as it is, and the 3D view, cropping, DEMs, edits and exports read its nodes from there.
No octree of its own is built, so a COPC file imports in the time it takes to copy it,
where a plain LAZ of the same size is decoded and sorted point by point. Its CRS (the
WKT or GeoKey record) is kept with the cloud and written back on export. Clouds WebSfM
makes are kept in its own octree, which needs no decompression on every read, and
**Export ▸ Point Cloud ▸ COPC** writes any cloud as a COPC file, node for node from its
octree, for QGIS, Potree, PDAL or a web viewer.

See also: [Cloud-Optimized GeoTIFF](help:cloud-optimized-geotiff), the same idea for
rasters, and [Point Cloud Tools ▸ COPC files](guide:point-cloud-tools).
`,Zo=`---
id: dem-coregistration
title: DEM Co-registration
aliases: co-registration, co-register, co-registered, Nuth & Kääb
summary: Moving one elevation model onto another, by the shift and tilt that make their stable ground agree, before they are compared.
refs: nuth2011, xdem2026
---
Two [digital elevation models](help:digital-elevation-model) of the same ground rarely
sit exactly on top of each other. Their georeferences came from different control, so
one is shifted by a few metres, raised or lowered, or tilted. On flat ground a
sideways shift does not show; on a slope it reads as height error, and on a mountain
it can be most of the difference. Co-registration finds that offset on ground that has
not changed, and removes it, so what is left is the real error, or the real change.

![Left, a DEM's profile drawn a little to the right of the reference profile over a ridge; below, the differences are negative on the rising slope and positive on the falling one. Right, after the DEM is moved left by the fitted shift, the profiles coincide and the differences vanish.](assets/dem-coregistration.svg)

**Nuth & Kääb** (2011) find the horizontal shift from the slopes. A DEM displaced by a
distance *t* in a direction θ differs from its reference, on a slope of angle α
facing ψ, by about *t*·tan α·cos(ψ − θ), plus any vertical offset. Divided by tan α,
the differences follow a cosine of the slope's aspect, whose amplitude and phase are
the shift. The fit is repeated from the moved DEM until the step is small. The
vertical offset is then the median of what is left, and a tilt a plane (or a curved
surface) fitted to it. A block whose scale was weakly held (a few film frames over flat
ground) can also come out slightly too large or small; a scale about the middle of the
stable ground, fitted after the shift, takes that up.

[xDEM](https://xdem.readthedocs.io), a Python library for DEM analysis, chains these
steps the same way, and WebSfM follows its order. The comparison must be on stable
ground: rock, roads, buildings. On a glacier, the ice that thinned between the two
dates would otherwise be "corrected" away. See [Co-register DEM](guide:coregister-dem).
`,Ko=`---
id: dem-of-difference
title: DEM of Difference
aliases: DEM of difference, DEMs of difference, DoD
summary: The height difference between two elevation models of the same ground, and the volume of material gained or lost between them.
---
Subtract one [digital elevation model](help:digital-elevation-model) from another
of the same area, cell by cell, and what is left is change: a stockpile that grew,
a slope that slid, a riverbank that eroded. Summed over an area, the differences
times the cell area give the **volume** gained (where the newer surface lies higher)
and lost (where it lies lower).

![Two profiles of one slope at two dates: the area between them shaded red where the later surface is lower (material removed) and blue where it is higher (added).](assets/dem-of-difference.svg)

Two things decide whether the numbers mean anything. The two models must be in the
same coordinate system and [vertical datum](help:vertical-datum): a geoid offset
between them shows up as a uniform "change" over the whole area. WebSfM converts the
reference into the DEM's datum when both declare ellipsoidal, EGM96 or EGM2008
heights. And their difference has an uncertainty of its
own, the combined vertical error of both models; a change smaller than that is
noise. Comparing the two DEMs on stable ground first (Evaluate ▸ DEM vs Reference)
shows both the offset and the noise level.

In WebSfM, the **Volume** tool on the computed DEM can take an imported reference DEM
as its base, so the result is gain, loss and net change inside a polygon. Without one,
the global background terrain (about 30 m cells) can be the base: enough to see a
large change or an offset of the whole DEM, not a small one. See
[Build DEM](guide:dem).
`,Yo=`---
id: digital-elevation-model
title: Digital Elevation Model
aliases: DEM, elevation model, digital elevation models, height map
summary: A raster grid of terrain heights — a top-down map where each cell stores the elevation of the ground at that location.
---
A **Digital Elevation Model (DEM)** is a regular grid laid over the survey area
in which every cell stores a single height value. It is the map-form summary of
the reconstruction's shape: where the sparse and dense clouds are irregular
scatterings of 3D points, the DEM resamples them into an evenly-spaced raster
that GIS tools and downstream analysis can consume directly.

WebSfM builds the DEM by projecting the dense [point cloud](help:point-cloud)
onto a local horizontal plane, binning the points into grid cells, and taking a
representative height per cell. Cells with no points are filled by
inverse-distance-weighted interpolation from their neighbours, and a hillshaded
preview is rendered so relief is easy to read at a glance.

![A scattered dense cloud in plan view over a grid, one cell's three points shown side by side collapsing to one height, and the resulting DEM grid of one colour per cell, its single empty cell filled by interpolation from its neighbours.](assets/dem-binning.svg)

Built from every point, the DEM is a **surface model (DSM)**: it runs over roofs and
tree tops. A **terrain model (DTM)** of the bare earth needs the ground points alone,
which [ground classification](help:ground-classification) provides.

The cell size is the DEM's [ground sample distance](help:ground-sample-distance),
and choosing it is the main decision the user makes: finer than the point
spacing produces holes that have to be interpolated, coarser throws away
resolution the dense cloud actually contains.

The DEM records terrain height; the [Orthophoto](help:orthophoto) records
appearance over the same footprint. Both are derived from the dense geometry
produced by [Multi-View Stereo](help:multi-view-stereo), and both can be
exported as georeferenced GeoTIFFs when the project is tied to real-world
coordinates.
`,Qo=`---
id: elevation-profile
title: Elevation Profile
aliases: elevation profile, elevation profiles, height profile, terrain profile
summary: Heights read off a DEM along a line, plotted against the distance along it. A side view of the terrain where the line was drawn.
---
An **elevation profile** cuts the terrain along a line and shows it from the side:
distance along the line on one axis, height on the other. It answers questions a map
view hides, such as how steep a slope really is, whether a road clears a crest,
where a channel's bed lies, or how tall a bank is.

The heights come from a [DEM](help:digital-elevation-model), sampled at points spaced
along the line. Spacing them about one DEM cell apart reads every cell the line
crosses; closer spacing adds nothing the DEM does not contain, wider spacing can step
over a narrow ditch or wall. Between cell centres the height is interpolated.

![Left, a DEM in plan view with a line from A to B drawn across a valley and through a hole with no height. Right, the profile along the line, height against distance: it falls into the valley and rises again, with a gap where the line crosses the hole.](assets/elevation-profile.svg)

A profile is only as honest as its gaps. Where the DEM has no height (a hole, water
the cameras could not see, the edge of the raster) a profile should show a gap rather
than a line drawn across it, which would invent terrain. The distance is measured on
the map, horizontally, so on a steep slope the length of the ground itself is longer
than the profile's distance axis.

In WebSfM, **Tools ▸ Measure ▸ Profile** draws a polyline on the DEM in front,
samples it at about one-cell spacing with holes left as gaps, and reports the length,
the height range and the relief; **Export profile CSV** downloads distance and height
per sample. For a vertical slice of a point cloud rather than a DEM, use
**Section…**. See [Build DEM](guide:dem).
`,Jo=`---
id: gap-interpolation
title: Gap Interpolation
aliases: gap filling, hole filling, nodata cells, IDW, inverse distance weighting, inverse-distance weighting
summary: Filling raster cells that received no measurement (nodata) from measured cells nearby. Inverse distance weighting blends them; nearest neighbour copies the closest one.
refs: shepard1968
---
A DEM or an orthophoto is a regular grid, and the points and photos it is made from
are not. Some cells receive nothing: no point fell into a DEM cell, or no photo
could colour an orthophoto pixel. Those cells are **nodata**. They are marked as
missing rather than set to zero, so GIS software skips them instead of reading a
height of 0 m (a DEM GeoTIFF records its nodata value; an orthophoto leaves the
pixel transparent).

Small gaps are an artefact of the grid, not missing knowledge: a cell finer than
the point spacing, or a pixel between two that were sampled. Filling those from
their neighbours is safe. The methods:

- **Inverse distance weighting (IDW)** takes a weighted average of the measured
  cells within a radius, the closer ones counting more. It gives smooth fills:
  $$z_0 = \\frac{\\sum_i z_i / d_i^2}{\\sum_i 1 / d_i^2}$$
- **Nearest neighbour** copies the value of the closest measured cell. It keeps hard
  steps such as a roof edge, but looks blocky.
- **None** leaves the gap as nodata, which shows exactly where nothing was measured.

![A raster with four one-cell holes and one large hole, before and after filling. The small holes are filled, a circle of the radius around one showing measured cells inside it; in the large hole only the rim is filled, and a circle around an interior cell holds no measured cell, so the interior stays nodata.](assets/gap-interpolation.svg)

**The radius is the safety limit.** A cell is filled only when a measured cell lies
within the radius, and filled cells never feed further fills, so interpolation cannot
creep across a large gap one step at a time. A large gap, such as a lake, a roof no
camera saw from above, or the area behind a building, stays nodata: filling it would
invent surface that was never measured. A large radius, especially on a sparse
cloud, does exactly that.

A terrain model is the exception. Once [ground classification](help:ground-classification)
removes a building, the ground under it is a gap no radius should bridge, yet a DTM
needs a height there. The DEM's **Fill enclosed gaps** handles that case
separately. It fills only gaps that measured cells surround on all sides, using a
smooth multi-resolution average of those cells (pull–push), and leaves every gap
that reaches the edge of the survey as nodata.

WebSfM fills gaps in two places, each with IDW over a radius of 2 cells by default.
The [DEM](guide:dem) fills empty height cells, and never grows beyond the measured
extent. The [orthophoto](guide:orthophoto) fills uncoloured pixels, but only inside
the surface: where the surface itself has no height, such as a DEM hole, the pixel
stays transparent. Filled colour is cosmetic; it cannot recover imagery that every
camera missed.
`,e0=`---
id: ground-classification
title: Ground Classification
aliases: ground classification, ground filter, cloth simulation filter, CSF, digital terrain model, DTM, bare-earth
summary: Separating the points on the terrain from those on buildings, vegetation and objects, so a terrain model (DTM) can be built from the ground alone. WebSfM uses a cloth simulation filter.
refs: zhang2016
---
A point cloud of a landscape mixes the terrain with everything standing on it. A
[DEM](help:digital-elevation-model) of all points is a **digital surface model
(DSM)**: it runs over roofs and tree tops. A **digital terrain model (DTM)** is the
bare earth beneath them. It needs to know which points are ground, and the photos
alone cannot say. Ground classification decides it from the cloud's shape.

WebSfM uses the **cloth simulation filter** (CSF; Zhang et al., 2016). Picture the
cloud from below, and a cloth pushed up against it from underneath:

1. A grid of cloth particles starts below the lowest point. Each cell's ground
   candidate is the lowest point in it.
2. Every step pushes each free particle up, and springs to its neighbours pull it
   back towards them. A particle that reaches its cell's lowest point sticks there.
3. Where the terrain is open, the cloth sticks to it. Under a roof the cloth comes up
   against the wall foot on all sides and spans the gap, because the springs stop it
   rising far above the particles that stuck. A tree is spanned the same way, or
   reached where the cameras saw the ground between the branches.
4. **Slope smoothing** spreads sticking particles onto neighbouring cells where the
   ground continues without a step. That pulls a stiff cloth onto steep slopes.
5. Each point is ground when it lies within a tolerance of the cloth. Points higher
   than that are above ground, and points lower are noise.

![A side view of a cloud with open ground, a house and a tree, and a cloth pushed up from below: it touches the open ground, spans under the roof between the wall feet and reaches the ground between the tree's branches. Points within the tolerance of the cloth are ground, the roof, walls and canopy above ground.](assets/ground-classification.svg)

The cloth's resolution and stiffness set what it can span and what it can follow. A
cloth that bridges a 40 m roof also lifts off a sharp ridge narrower than that.
The [guide](guide:classify-ground) gives starting values.

The classes are the ASPRS LAS codes that GIS software reads: 2 ground,
1 unclassified, 7 low point (noise), and 0 for points never classified. A DTM made
from the ground class has holes where buildings stood. [Gap
interpolation](help:gap-interpolation) bridges them.
`,t0=`---
id: level-of-detail
title: Level of Detail (point clouds)
aliases: level of detail, level-of-detail, point budget, octree
summary: Drawing a big point cloud from an octree of ever finer subsamples, so only the points the view can show are loaded and drawn.
---
A graphics card can draw a few million points smoothly, but a dense cloud or a LiDAR
survey easily has a hundred million. Most of them would land on the same screen pixel
anyway: from far away, one point in a hundred is enough to show the shape.

So WebSfM stores a big cloud as an **octree**. The cube around the cloud is split into
eight smaller cubes, those again, and so on. Every cube (a *node*) keeps a thin,
even sample of the points inside it, about one per cell of a 128 × 128 × 128 grid over
the cube, and passes the rest on to its eight children. The top node is a coarse
overview of the whole cloud; each level below doubles the detail, and every point is
in exactly one node. This is the scheme of Potree and of COPC (Cloud Optimized Point
Cloud) files.

![An octree over a terrain cloud in three steps: the root cube with a sparse, even sample of the whole cloud; one child cube adding its own sample, denser in its corner; and that child's child adding more again, the nodes' cubes outlined.](assets/level-of-detail.svg)

While you orbit, the viewer walks the octree from the top and takes the nodes in the
view that are largest on screen first, until the **point budget** is spent (5 million
by default, Settings ▸ Map & 3D). Nodes that are not loaded yet are read from the
project's storage in the background, so the view sharpens from coarse to fine. Nodes
already loaded stay on the graphics card until it needs the room for others.

Dense clouds of 4 million points or more get their octree automatically when they are
made or imported. It is saved with the project, so it is built only once; an edit
that changes the points (a selection deleted or reclassified) builds it again. A LAS or LAZ
file too large to hold in memory goes straight into an octree as it is read: a
*streamed* cloud, whose points exist only there (see
[Point Cloud Tools](guide:point-cloud-tools)). A large COPC file needs no octree of
ours: it has its own, and is read in place.

The same octree is what **Export ▸ 3D Tiles** writes for a globe viewer, one
[3D Tiles](help:3d-tiles) tile per node, so CesiumJS streams the cloud the way the
3D view does (see [Export 3D Tiles](guide:export-3d-tiles)).
`,a0=`---
id: main-product
title: Main product
aliases: main product, main dense cloud, main mesh, main DEM, main orthophoto, outdated product
summary: One product of each kind is the main one, the input the next step uses; a product built on something that has changed since is marked outdated.
---
A project can hold several dense clouds, meshes, DEMs and orthophotos: a rebuild adds a
new one beside the old ones rather than replacing it, unless the build dialog's
**Output ▸ Replace the main …** is on. One of each kind is the **main** one, marked
*main* in the sidebar once there are two. It is what the next step uses: a DEM is
built from the main dense cloud, a mesh-surface orthophoto from the main mesh, a
DEM-surface orthophoto from the main DEM. Being main only decides the input: any DEM
or orthophoto, main or not, opens in its own tab, goes on the 2D map, takes a
symbology and downloads. A new build becomes the main one and takes the place of the
one before on the map; right-click another product ▸ **Set as main** to use that one
instead. The sparse model has its main one
too, for the same reason.

A product is **outdated** when something it was built from has changed since: the
sparse model was rebuilt or edited (Optimize cameras, Gradual selection), the dense
cloud under a DEM was rebuilt in its place, or the main sparse model is now another
one. It carries an *outdated* badge, and its tooltip and **Show information** say why.
An outdated product is kept, never removed for you, and it stays on offer as the input
of a tool, named *outdated* there: comparing an old surface with a new one is a reason
to pick it. Products built on an outdated one are outdated too. An imported cloud is
built from nothing in the project, so it is never outdated.

Metashape works the same way: each chunk has a default point cloud, model, DEM and
orthomosaic, and the build dialogs ask whether to replace the default one.
`,r0=`---
id: mesh-decimation
title: Mesh Decimation
aliases: decimation, decimate, quadric edge collapse, quadric error metrics, mesh simplification
summary: Reduces a mesh's triangle count by collapsing edges where the surface is flat, keeping triangles where it bends.
refs: garland1997
---
A Poisson [mesh](help:mesh) comes out with millions of triangles, far more than a
viewer, a GLB export or a web page wants, and most of them sit on flat surface a
fraction of that count would describe just as well. **Decimation** builds a lighter
mesh of nearly the same shape.

It works by **edge collapse**: merge the two ends of an edge into one vertex, and
the two triangles that shared the edge disappear. The questions are which edges to
collapse and where to put the merged vertex. **Quadric error metrics** (Garland &
Heckbert, 1997) answer both. Every vertex remembers the planes of the triangles
around it, stored as a small matrix $Q$ that gives the sum of squared distances from
any point to those planes:

$$\\text{error}(v) = \\sum_{p} (p^{\\top} v)^2 = v^{\\top} Q\\, v$$

Collapsing an edge adds the two ends' matrices, puts the merged vertex where that
sum is smallest, and costs that smallest sum. On flat ground all the planes agree and
a collapse costs almost nothing; across a ridge or a corner it costs a lot. Taking
the cheapest edges first therefore removes triangles from flat areas and keeps them
where the surface bends.

![Left, one edge collapse: a fan of triangles around the edge v1 to v2, the two triangles on the edge shaded red, and after it one merged vertex v̄ placed where the summed squared distance to the faces' planes is least. Right, a terrain mesh decimated from 512 triangles to 110: large triangles on flat ground, small ones along a ridge.](assets/mesh-decimation.svg)

In WebSfM, **Tools ▸ Mesh ▸ Decimate** reduces to a share of the triangles (a
quarter by default) or to a set count. A collapse that would fold a triangle over or
make an edge shared by more than two triangles is refused. **Preserve the boundary**
(on by default) makes collapses along an open edge expensive, so a terrain outline
or a cut is not eaten away. The merged vertex takes the colour interpolated along
the collapsed edge, and the result is a new mesh. See [Build Mesh](guide:mesh).

A large mesh is decimated in **blocks**, one per worker: each block with the vertices
it shares with another block locked (never moved or removed), so the blocks still meet
when joined. The blocks stop a fifth above the target, and one last pass over the
joined mesh takes the cheapest collapses left, which include the seams the locks kept
dense. This is several times faster than one pass over the whole mesh, at the same or a
slightly smaller error.

**Export ▸ 3D Tiles** decimates too, to build the coarser levels of a
[3D Tiles](help:3d-tiles) tileset: there the vertices on a tile's border are locked,
never moved or removed, so neighbouring tiles decimated apart still meet.
`,n0=`---
id: mesh-smoothing
title: Mesh Smoothing
aliases: Taubin smoothing, Laplacian smoothing, smooth mesh
summary: Moves each vertex of a mesh towards the average of its neighbours to remove small bumps. Taubin's variant alternates a shrinking and an inflating step, so the surface keeps its size.
refs: taubin1995
---
A reconstructed [mesh](help:mesh) carries fine noise: small bumps and ripples from
depth noise in the points it was built from. **Laplacian smoothing** removes it by
moving every vertex part of the way towards the average of the vertices it shares an
edge with. Repeated, that irons out the noise, but it also shrinks the surface:
every convex bump moves inwards, a closed object deflates towards its centre, and an
open terrain mesh pulls in at its edges.

**Taubin smoothing** (1995) avoids the shrinkage by alternating two steps in every
iteration: a shrinking step with a positive weight $\\lambda$, then an inflating step
with a negative weight $\\mu$ slightly larger in magnitude ($\\mu < -\\lambda$):

$$v \\leftarrow v + \\lambda\\,\\Delta v, \\qquad v \\leftarrow v + \\mu\\,\\Delta v$$

where $\\Delta v$ is the average of the neighbours minus $v$. Together the two steps
act as a low-pass filter. Fine noise, which changes from vertex to vertex, is damped,
while broad shape passes almost unchanged.

![A noisy closed outline, the same after 60 Laplacian passes (smooth but visibly smaller than the dashed true shape), and after 60 Taubin passes (smooth and the size of the true shape).](assets/mesh-smoothing.svg)

Smoothing cannot add information. More iterations remove coarser noise but also
round off real edges and corners, so use as few as do the job.

In WebSfM, **Tools ▸ Mesh ▸ Smooth** runs Taubin smoothing with $\\lambda = 0.5$ and
$\\mu = -0.53$, 10 iterations by default. **Keep the boundary fixed** (on by default)
pins every vertex on an open edge, so a terrain mesh keeps its outline. The
triangles and colours are unchanged, and the result is a new mesh. See
[Build Mesh](guide:mesh).
`,s0=`---
id: mesh
title: Mesh
aliases: meshes, triangle mesh, surface reconstruction, poisson reconstruction, screened poisson
summary: A connected triangulated surface fitted through the dense cloud — the step from a scatter of points to a watertight, renderable object.
refs: kazhdan2013
---
A **mesh** turns the dense [point cloud](help:point-cloud) into an actual
surface: vertices joined into triangles, with a defined inside and outside. Points
alone cannot be shaded, textured, sectioned, or measured for volume; a mesh can.

WebSfM uses **screened Poisson surface reconstruction**, which reframes surface
fitting as solving a partial differential equation. The oriented points — position
plus normal — are treated as samples of the gradient of an indicator function
that is 1 inside the object and 0 outside; solving for that function over an
octree and extracting an isosurface yields the mesh. The "screened" variant adds
a term pulling the surface through the input points themselves, so it stays
faithful to the data rather than merely smooth.

**Normals are required, and they come for free here.** Poisson reconstruction
needs a normal per point, which normally means a separate estimation pass with
its own orientation ambiguity. WebSfM instead reuses the surface normals that
[PatchMatch](help:patchmatch) already fitted per pixel — they are consistently
oriented toward the camera that saw them by construction.

![Screened Poisson meshing in a cross-section, in four panels: points with their normal arrows, with an unsampled gap in the middle; the octree subdivided finely around the points; the closed isosurface, which balloons over the gap and closes underneath; and the surface after trimming, kept only where points support it, the gap left open.](assets/poisson-mesh.svg)

Poisson always produces a *closed* surface that is defined everywhere. It will
balloon a smooth hull across regions nothing observed, and it wraps every small
speck of fusion noise in its own shell. Four details keep the result honest:

- **Iso level.** The surface is extracted at the average of the solution at the
  input samples (weighted by how many points each sample stands for), not at the
  naive zero level.
- **Support trimming.** Each sample carries how many dense points it represents.
  Surface whose support falls below a fraction of the typical sample's is removed:
  the extrapolated hull and the shells around specks.
- **Hole refill.** A small, closed region the trim opened inside otherwise solid
  surface is a hole the solve rightly bridged, so it is put back.
- **Floating pieces.** Disconnected pieces that explain only a sliver of the
  cloud's points are dropped. They are judged by the points they explain, not by
  their area, because Poisson inflates a tiny speck into a sizeable ball.

The main tunable is **octree depth**: each extra level halves the cell size,
capturing finer detail at roughly four times the triangles and work on a surface.
By default WebSfM picks it from the cloud, for leaves a few point spacings wide and
within a triangle limit, so the mesh grows with the block up to a size the browser
holds; a depth set by hand is lowered only when the cloud is too sparse to use it. Vertex colour is transferred
from the nearest dense voxel cell, and the result exports as PLY or GLB.
`,i0=`---
id: multiband-blending
title: Multiband Blending
aliases: multiband blending, multi-band blending, Laplacian pyramid, Laplacian pyramid blending
summary: Joining two images at a seam band by band, fine detail over a short distance and brightness over a long one, so the seam shows neither a step nor a double image.
refs: burt1983
---
Where two photos meet in a mosaic, a plain cross-fade has to choose one width for
everything. A narrow fade leaves a visible step wherever the photos differ in
brightness; a wide one hides the step, but any detail that does not line up exactly
shows twice, as a soft double image across the whole band.

**Multiband blending** (Burt and Adelson, 1983) splits each photo into frequency
bands with a **Laplacian pyramid**: the photo blurred and halved in size again and
again, each level keeping only the detail the next coarser level lacks. The seam's
mask goes through the same blur. Each band is then mixed with the mask blurred to
its own level: the finest detail switches from one photo to the other within a pixel
or two, so nothing ghosts, while the coarsest band, which carries brightness and
colour casts, fades over a wide distance, so nothing steps. Adding the bands back
together gives the blended image. Away from the seams every pixel keeps its own
photo's colour.

![Two photos of the same ground, one exposed brighter, cut at a seam with a visible step. The image split into three bands, fine detail, medium and coarse brightness, each mixed with its own mask: a sharp step for fine detail, a wide ramp for brightness. The bands added back give an image with no step.](assets/multiband-blending.svg)

In an [orthophoto](help:orthophoto) WebSfM blends in five bands, so the coarsest
fades over about a hundred pixels either side, after per-photo colour balance has already
removed most of the exposure difference. See [Seamline](help:seamline) and
[Build Orthophoto](guide:orthophoto).
`,o0=`---
id: orthophoto
title: Orthophoto
aliases: orthophotos, orthomosaic, orthoimage, ortho
summary: A photo corrected so every pixel is viewed straight down at a constant scale, giving a map-accurate, measurable image.
refs: burt1983, brown2007, boykov2001
---
An **orthophoto** is an aerial image that has been geometrically corrected so
that it reads like a map: every pixel appears as if viewed from directly above,
at a single uniform scale, with the distortions of perspective and terrain
relief removed. Because the scale is constant, you can measure true distances
and areas directly off the image.

A raw photo cannot do this — objects lean away from the image centre and tall
terrain is displaced — because the camera sees the world in perspective. WebSfM
removes those effects by reprojecting the source photos through the recovered
camera poses and the scene geometry, reusing the cached
[depth maps](help:depth-map) as a z-buffer so that only the surface actually
visible in each direction contributes colour.

![Left, a perspective camera over a hill and a building: rays to the roof corners and the hilltop, carried down to the ground, land away from where they stand, so the building leans out, and the ground behind the building is hidden from this photo. Right, the orthophoto's parallel rays straight down put every point over its own place.](assets/orthophoto-vs-perspective.svg)

Most ground is seen by several photos, so an orthophoto is also a **mosaic**: each
area has to come from one of them. WebSfM prefers the photo that looks most nearly
straight down on an area, at the finest ground resolution, so on a flight at one
altitude the ground splits into regions around each photo's nadir point, and the
borders between regions are the **seamlines**. Choosing whole regions rather than
pixel by pixel keeps buildings and trees from leaning differently from one pixel to
the next, and a [graph cut](help:graph-cut) bends the seams around buildings and
trees, where neighbouring photos disagree. Two corrections then hide the seams.
**Colour balance** gives each photo one brightness gain per colour channel, fitted by
least squares so that overlapping photos agree (after Brown & Lowe, 2007), starting from
the exposure in each photo's EXIF.
[Multiband blending](help:multiband-blending) mixes the photos at each seam, fine
detail over a pixel or two and brightness over a wide band. Both work in linear
light, the physical intensity before display gamma.

![Nine nadir points of a 3 × 3 photo block, each with the region of ground its photo colours, the regions bordered by seamlines with a blending band either side; at one building the straight border through the roof is replaced by a seam that bends round it.](assets/ortho-seamlines.svg)

Where a surface is hidden from every camera, no colour can be recovered — the
orthophoto's holes are an honest map of what the block did not see, and are best
fixed by taking more photos rather than by interpolation.

Orthophoto generation therefore depends on the dense geometry produced by
[Multi-View Stereo](help:multi-view-stereo) and pairs naturally with the
[Digital Elevation Model](help:digital-elevation-model): the DEM stores height,
the orthophoto stores appearance, over the same ground.
`,l0=`---
id: point-classes
title: Building and Vegetation Classes
aliases: building class, vegetation class, low vegetation, medium vegetation, high vegetation, covariance features, excess green
summary: How Classify Points tells buildings from trees and shrubs above the ground, from the shape of each point's neighbourhood and its colour.
refs: weinmann2015, woebbecke1995
---
After [ground classification](help:ground-classification), every point above the ground
is still just "above ground". Classify Points sorts them further into the ASPRS LAS
classes **Building** (6) and **Low**, **Medium** and **High vegetation** (3, 4, 5);
whatever is neither (a car, a fence, a pole) stays **Unclassified** (1).

It looks at the shape of each point's neighbourhood, a sphere of about a metre. The
spread of the points there, taken as a covariance matrix, has three axes (Weinmann et
al., 2015):

- On a **surface**, a roof or a wall, the points spread along two axes and hardly along
  the third. The neighbourhood is *planar*, and its thin axis is the surface normal.
- In a **tree crown** or a shrub, the points spread along all three: the neighbourhood
  *scatters*.

Planar points join into surfaces where their normals agree. A surface high and large
enough above the ground is a building, together with its edges and corners, which see
two planes at once and so do not look planar themselves. Scattering points are
vegetation, unless they sit right next to a surface (the edges of a car, of a wall too
small to be a building). Where the cloud has colour, green points are vegetation too,
found with the **excess green** index 2g − r − b on the chromatic coordinates
(Woebbecke et al., 1995), and a green surface is never a building. A point's
vegetation class comes from how high its part of the plant reaches above the ground.

To stay fast on dense photogrammetric clouds, the neighbourhoods are taken over voxels
of a quarter metre rather than over every point; each point takes its voxel's class.
These are rules, not a trained classifier: they separate roofs from crowns well, but a
very smooth crown can read as a surface, and a flat patch inside a crown as a roof.
The [guide](guide:classify-ground) says how to tune them, and wrong points can be
reassigned by hand.
`,h0=`---
id: seam-levelling
title: Seam Levelling
aliases: seam levelling, seam leveling
summary: Brightening or darkening each texture chart smoothly so that the two sides of every seam between photos meet.
refs: waechter2014
---
In a [textured mesh](help:texture-atlas), each chart is cut from a different photo,
and where two charts meet the photos rarely agree exactly. Light falls differently,
lenses darken towards their corners, and a camera exposes each shot on its own. Gains
per photo fix the average difference, but a seam can still show as a step.

Seam levelling (Waechter, Moehrle and Goesele, 2014) adds a correction to every chart
that varies smoothly across it. The correction is solved for the whole model at once,
so that at every seam vertex the two sides end up with the same colour, while inside a
chart neighbouring vertices change as little as possible. Deep inside a large chart the
correction fades towards the value its seams agree on, so the photo's own detail is
kept.

![Brightness along a line across a seam between chart A and chart B: before, a step at the seam; the correction added, a smooth ramp up on chart A's side and down on chart B's, fading away from the seam; after, the same detail with no step.](assets/seam-levelling.svg)

Two choices keep it from doing harm. WebSfM levels **brightness only**: correcting
red, green and blue separately turned a vine chart purple where its seams met brick.
And a seam whose two sides differ a lot, which usually means misaligned detail rather
than a colour shift, pulls less. Corrections are capped at 40 grey levels. See
[Texture Mesh](guide:texture-mesh).
`,c0=`---
id: seamline
title: Seamline
aliases: seamlines, seam line, seam lines, colour balance, color balance, feathering, seam blending
summary: The border in an orthomosaic where the colour switches from one source photo to the next. Mosaicking decides where the seams run, then hides them with colour balance and seam blending.
refs: boykov2001, boykov2004
---
Most ground in an aerial survey is seen by several photos, so an
[orthophoto](help:orthophoto) is a **mosaic**: each area has to come from one of
them. The border where one photo's area meets the next is a **seamline**. Two things
can show there. Geometry: a building that leans one way in one photo and the other
way in the next, or an edge that does not quite line up. And colour: the photos
differ in exposure, vignetting and the angle of the sun.

**Where the seams run.** The simplest choice gives each area to the photo that
looks most nearly straight down on it, at the finest ground resolution. On a flight
at one altitude this splits the ground into regions around each photo's nadir point,
like the cells of a Voronoi diagram, and keeps neighbouring pixels in the same photo,
so buildings and trees lean consistently inside a region. But the borders then run
wherever the midpoints fall, often straight through a roof or a tree, and there the
two photos show it from different sides. WebSfM's default places the seams by
[graph cut](help:graph-cut) instead: each pixel still prefers its most nadir photo,
but every pixel of seam costs the colour difference between the two photos there, so
the seams bend around buildings and trees and follow open ground and roads, where the
photos agree.

![Two photos meeting at a seam over a building that each photo sees leaning a different way. Left, the nearest-nadir seam runs straight through it and the roof breaks at the seam; right, the graph-cut seam bends round it and the whole building comes from one photo. Below, a strip across the seam with an exposure step, and the same strip after colour balance with none.](assets/seamlines.svg)

**Hiding them.** Two corrections work in linear light, the physical intensity before
display gamma:

- **Colour balance** gives each photo one brightness gain per colour channel, fitted
  by least squares so that overlapping photos agree (after Brown & Lowe, 2007). It
  starts from the exposure each photo's EXIF records, so only what that does not
  explain is fitted, and each gain stays within two stops of that start.
- **Seam blending** mixes the two photos at each seam. The default,
  [multiband blending](help:multiband-blending), mixes fine detail over a pixel or
  two and brightness over about a hundred either side, so the seam shows neither a step nor a
  double image. **Feathering** cross-fades the photos over one band either side of
  each seam: a wider band hides larger colour steps, but small misalignments then
  show as a soft double image inside it. A width of 0 gives hard seams.

All of this applies to the **Mosaic** blend, the default. The log reports how visible the
seams are: the colour step across seams compared with the step inside one photo
(×1 means the seams do not show in colour). See
[Build Orthophoto](guide:orthophoto).

A [textured mesh](help:texture-atlas) has seams for the same reason: neighbouring
triangles that take different photos. There, [view selection](help:view-selection)
keeps them few, and the same per-photo gains level the colours across them.
`,d0=`---
id: terrain-derivatives
title: Terrain Derivatives
aliases: terrain derivative, hillshade, hillshading, slope and aspect
summary: Slope, aspect and hillshade, rasters computed from the DEM's local height gradient. They show how steep the ground is, which way it faces, and how it looks lit by a low sun.
refs: horn1981, mark1992
---
A [DEM](help:digital-elevation-model) stores height, but most questions about terrain
are about how height *changes*. Three classic rasters are derived from the local
gradient:

- **Slope**: how steep the ground is, in degrees from horizontal or in percent
  (rise / run × 100, so 45° is 100 %).
- **Aspect**: which way the ground faces downhill, in degrees clockwise from north.
  Flat ground has no aspect.
- **Hillshade**: how bright the surface would be under a sun at a given direction
  (azimuth) and height (altitude), which is the relief shading of a topographic map.
  By convention the sun comes from the north-west (315°) at 45°. With a sun from the
  south most viewers see valleys as ridges. A **multidirectional** hillshade blends
  several sun directions, so no slope facing away from the sun disappears into shadow.

All three come from one estimate of the gradient: **Horn's method**, the weighted
3×3 finite difference that GDAL's \`gdaldem\` uses. For each cell it compares the
heights of the columns east and west of it, and the rows north and south, counting
the nearer neighbours twice:

$$\\frac{\\partial z}{\\partial x} = \\frac{(z_{NE} + 2z_{E} + z_{SE}) - (z_{NW} + 2z_{W} + z_{SW})}{8\\,\\Delta x}, \\qquad \\text{slope} = \\arctan \\lVert \\nabla z \\rVert$$

![One DEM tile four ways: heights as a colour ramp; slope, pale where flat and dark red where steep; aspect, coloured by the compass direction each slope faces, with a colour wheel; and a hillshade lit from the north-west, the sun's direction drawn as an arrow.](assets/terrain-derivatives.svg)

**The units must match.** Slope compares a vertical rise with a horizontal run, so
both must be in the same unit. Metres over metres works. A DEM in degrees of
longitude and latitude does not, and WebSfM refuses it: build the DEM in a projected
[CRS](help:coordinate-reference-system) instead. In a projected CRS the grid spacing
also carries the projection's scale factor, which WebSfM corrects at the DEM centre.

In WebSfM, **Tools ▸ Products ▸ Slope, aspect, hillshade** writes each chosen raster
as a GeoTIFF on the DEM's own grid and CRS (slope in degrees and a hillshade by
default). A cell next to a hole or the edge uses its own height for the missing
neighbour, so it still gets a one-sided estimate; a nodata cell stays nodata in
every product. The hillshade drawn under a DEM on the map is a quicker preview
computed separately, not this export. See [Build DEM](guide:dem).
`,u0=`---
id: texture-atlas
title: Texture Atlas
aliases: texture atlas, texture atlases, atlas page, atlas pages, UV coordinates, textured mesh, textured meshes
summary: The images that hold a mesh's texture, with every triangle's corners pinned to a spot on them by UV coordinates.
refs: waechter2014
---
A textured [mesh](help:mesh) carries its colour in images rather than in its
vertices. Each triangle corner gets two extra numbers, its **UV coordinates**, which say
where on an image that corner sits; the graphics card stretches the image region between
a triangle's three UVs across the triangle. Because the image has its own resolution,
a large triangle can still show fine detail, which a colour per vertex cannot.

A whole model rarely fits in one picture, so the texture is an **atlas**: many pieces,
called charts, packed side by side onto one or more square pages. A chart is a patch of
connected triangles that share one stretch of image. Between charts the UVs jump, and
the vertices on that border are stored twice, once for each chart.

![Left, a box with a grass top and brick sides, one triangle on the top marked with its corners 1, 2, 3. Right, one atlas page with the top and side charts packed side by side, and the same triangle's three UV corners marked on the top chart.](assets/texture-atlas.svg)

How the charts are made differs between programs. A general unwrapper cuts the
surface into pieces that lie flat with little distortion and then paints them. WebSfM,
like most photogrammetry software, lets the photos decide: a chart is a group of
triangles that took the same photo in [view selection](help:view-selection), and its UVs
are simply where its corners appear in that photo. The chart is then a rectangle cut out
of the photo, so the texture is the photo's own pixels.

Each chart keeps a margin of a few pixels of real image around it. Graphics cards blend
neighbouring pixels when they shrink a texture for distant viewing, and without the
margin the chart's edge would pick up the colour of whatever was packed next to it.

Formats: glTF/GLB embeds the pages in the file; OBJ refers to them from a separate
material (MTL) file. See [Texture Mesh](guide:texture-mesh).
`,m0=`---
id: view-selection
title: View Selection
aliases: view selection
summary: Choosing, for every triangle of a mesh, the one photo its texture comes from, trading sharpness against the number of seams.
refs: waechter2014
---
Most surface in a photogrammetry project is seen by several photos, so texturing a
mesh starts with a choice: which photo should each triangle show? Taking the best photo
for each triangle on its own gives the sharpest pixels, but neighbouring triangles then
jump between photos all the time. Every jump is a seam, where a small error in the camera
positions or a difference in lighting shows as a visible step.

View selection therefore weighs two things for the whole mesh at once:

- **Quality**: how well a photo sees the triangle. WebSfM scores it by the area the
  triangle covers in the photo, in pixels. A near, square-on view covers many pixels;
  a distant or grazing one covers few. A photo in which the triangle is hidden behind
  something else, partly outside the frame or under a mask is not a candidate at all.
- **Seams**: a cost for every pair of neighbouring triangles that chose different
  photos.

$$E = \\sum_{\\text{triangles}} \\Big(1 - \\frac{\\text{area}_{\\text{chosen}}}{\\text{area}_{\\text{best}}}\\Big) + \\lambda \\cdot \\#\\text{seam edges}$$

Minimising this over all triangles is a labelling problem on the mesh (a Markov random
field), solved approximately by passing messages between neighbouring triangles (loopy
belief propagation), as in Waechter, Moehrle and Goesele (2014). The weight $\\lambda$ is
the **Seam penalty** setting: higher means fewer, larger charts in the
[texture atlas](help:texture-atlas).

![A triangle mesh coloured by the photo each triangle takes its texture from, twice. With no seam penalty the colours are confetti, 137 seam edges; with a seam penalty they form large patches around each photo's nadir point, 44 seam edges.](assets/view-selection.svg)

See [Texture Mesh](guide:texture-mesh).
`,p0=`---
id: volume-cut-fill
title: Cut / Fill Volume
aliases: cut/fill volume, cut / fill, cut/fill, cut and fill, cut-and-fill, stockpile volume
summary: The volume of material above (cut) and below (fill) a base surface inside a polygon, measured on a DEM. The standard stockpile and earthworks measurement.
---
Draw a polygon on a [DEM](help:digital-elevation-model) and choose a **base**: the
surface the material sits on, or the level an excavation is dug to. Every cell whose
centre lies inside the polygon contributes its height above or below the base times
the cell's area. Material **above** the base is the **cut** (what would have to be
removed to reach the base), material **below** it the **fill** (what would have to be
added), and the **net** volume is cut minus fill.

$$V_{cut} = \\sum_{z_i > b_i} (z_i - b_i)\\,A, \\qquad V_{fill} = \\sum_{z_i < b_i} (b_i - z_i)\\,A$$

where $z_i$ is the DEM height of cell $i$, $b_i$ the base under it and $A$ the cell
area.

![A stockpile cross-section with the base plane through the polygon's two vertices dashed; DEM cells as columns, shaded gold above the base (cut) and blue where a dip lies below it (fill).](assets/volume-cut-fill.svg)

The base decides the answer more than anything else. A **plane through the polygon
vertices** follows sloping ground under a pile, so the vertices belong on the ground
at the pile's toe, not on the pile. A **horizontal** base (the lowest vertex, or a
known design level) suits a pit or a level pad. Another DEM as the base turns the
measurement into a [DEM of difference](help:dem-of-difference) between two dates.

Two limits come from the DEM itself. A cell with no height (a hole, or outside the
raster) contributes nothing, so a volume over a patchy DEM is too small; the
**coverage** says how much of the polygon was measured. And the volume is only as
good as the surface: a photogrammetric DEM of a pile sees its top, never the ground
under it, which is why the base has to be assumed.

In WebSfM, **Tools ▸ Measure ▸ Volume** draws the polygon on a DEM and offers a
best-fit plane, the lowest vertex, a custom height or an imported reference DEM as
the base. The units are the DEM's horizontal unit squared times its vertical unit,
and a projected CRS's scale factor is divided out. See [Build DEM](guide:dem).
`,f0=/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;function g0(a){return a.replace(/^\s*<!--[\s\S]*?-->\s*/,"")}function v0(a){const e=/\/glossary\/([^/]+)\//.exec(a);return e&&e[1]!=="assets"?e[1]:null}function b0(a,e="<string>"){const t=f0.exec(g0(a));if(!t)throw new Error(`Glossary entry missing frontmatter: ${e}`);const[,r,n]=t,s={};for(const h of r.split(/\r?\n/)){if(!h.trim())continue;const c=h.indexOf(":");c!==-1&&(s[h.slice(0,c).trim()]=h.slice(c+1).trim())}if(!s.id)throw new Error(`Glossary entry missing id: ${e}`);const o=new Set([s.title||s.id]);if(s.aliases)for(const h of s.aliases.split(",")){const c=h.trim();c&&o.add(c)}return{id:s.id,title:s.title||s.id,summary:s.summary||"",aliases:[...o],topic:v0(e),refs:Ti(s.refs),body:n.trim()}}const w0=new Set(["a","code","pre","script","style","button","svg"]),y0=new Set(["br","img","hr","input","wbr"]);function x0(a,e){const t=[];for(const r of a.values())if(r.id!==e)for(const n of r.aliases)t.push({alias:n,id:r.id,len:n.length});return t.sort((r,n)=>n.len-r.len)}function k0(a){return a.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}function S0(a,e=null){const t=T0(),r=x0(t,e);if(!r.length)return a;const n=new Set([...a.matchAll(/data-help-id="([^"]+)"/g)].map(c=>c[1])),s=a.split(/(<[^>]+>)/),o=[];let h=0;for(let c=0;c<s.length;c++){const m=s[c];if(c%2===1){const p=/^<\s*(\/?)\s*([a-zA-Z0-9-]+)/.exec(m);if(!p)continue;const[,f,x]=p,b=x.toLowerCase(),y=/\/>\s*$/.test(m)||y0.has(b);if(f){const k=o.map(S=>S.name).lastIndexOf(b);k!==-1&&(o[k].suppress&&h--,o.splice(k,1))}else if(!y){const k=w0.has(b)||/class\s*=\s*"[^"]*\b(no-help|katex)\b[^"]*"/.test(m);k&&h++,o.push({name:b,suppress:k})}continue}!m||h>0||(s[c]=A0(m,r,n))}return s.join("")}function A0(a,e,t){const r=[a];for(const{alias:n,id:s}of e){if(t.has(s))continue;const o=new RegExp(`\\b${k0(n)}\\b`,"i");for(let h=0;h<r.length;h+=2){const c=o.exec(r[h]);if(c){t.add(s),r.splice(h,1,r[h].slice(0,c.index),`<a href="#" class="glossary-link" data-help-id="${s}">${c[0]}</a>`,r[h].slice(c.index+c[0].length));break}}}return r.join("")}let Da=null;function T0(){if(Da)return Da;const a=Object.assign({"/src/glossary/algorithms/baseline.md":Mi,"/src/glossary/algorithms/coarse-to-fine.md":_i,"/src/glossary/algorithms/cycle-consistency.md":zi,"/src/glossary/algorithms/epipolar-geometry.md":Ei,"/src/glossary/algorithms/essential-matrix.md":Di,"/src/glossary/algorithms/fundamental-matrix.md":Ci,"/src/glossary/algorithms/graph-cut.md":Ri,"/src/glossary/algorithms/homography.md":$i,"/src/glossary/algorithms/icp.md":Ii,"/src/glossary/algorithms/image-retrieval.md":Pi,"/src/glossary/algorithms/keyframe-selection.md":Bi,"/src/glossary/algorithms/lowe-ratio-test.md":qi,"/src/glossary/algorithms/magsac.md":Oi,"/src/glossary/algorithms/matching-density.md":Li,"/src/glossary/algorithms/pnp.md":Fi,"/src/glossary/algorithms/preselection.md":ji,"/src/glossary/algorithms/ransac.md":Ni,"/src/glossary/algorithms/text-recognition.md":Gi,"/src/glossary/algorithms/triangulation.md":Hi,"/src/glossary/camera-sensor/camera-intrinsics.md":Wi,"/src/glossary/camera-sensor/camera-pose.md":Vi,"/src/glossary/camera-sensor/fiducial-marks.md":Ui,"/src/glossary/camera-sensor/fisheye-lens.md":Xi,"/src/glossary/camera-sensor/focal-length.md":Zi,"/src/glossary/camera-sensor/ground-sample-distance.md":Ki,"/src/glossary/camera-sensor/image-footprint.md":Yi,"/src/glossary/camera-sensor/image-mask.md":Qi,"/src/glossary/camera-sensor/image-sharpness.md":Ji,"/src/glossary/camera-sensor/lens-distortion.md":eo,"/src/glossary/camera-sensor/multispectral-rig.md":to,"/src/glossary/camera-sensor/panoramic-camera.md":ao,"/src/glossary/camera-sensor/principal-point.md":ro,"/src/glossary/camera-sensor/reflectance-calibration.md":no,"/src/glossary/camera-sensor/reseau.md":so,"/src/glossary/camera-sensor/rolling-shutter.md":io,"/src/glossary/camera-sensor/sensor.md":oo,"/src/glossary/core-sfm/bundle-adjustment.md":lo,"/src/glossary/core-sfm/cheirality.md":ho,"/src/glossary/core-sfm/descriptor.md":co,"/src/glossary/core-sfm/keypoint.md":uo,"/src/glossary/core-sfm/match-graph.md":mo,"/src/glossary/core-sfm/reprojection-error.md":po,"/src/glossary/core-sfm/self-calibration.md":fo,"/src/glossary/core-sfm/sift.md":go,"/src/glossary/core-sfm/structure-from-motion.md":vo,"/src/glossary/core-sfm/tie-point.md":bo,"/src/glossary/core-sfm/track.md":wo,"/src/glossary/dense-reconstruction/depth-map.md":yo,"/src/glossary/dense-reconstruction/geometric-consistency.md":xo,"/src/glossary/dense-reconstruction/multi-view-stereo.md":ko,"/src/glossary/dense-reconstruction/patchmatch.md":So,"/src/glossary/dense-reconstruction/photometric-consistency.md":Ao,"/src/glossary/dense-reconstruction/point-cloud.md":To,"/src/glossary/dense-reconstruction/statistical-outlier-removal.md":Mo,"/src/glossary/dense-reconstruction/surface-normal.md":_o,"/src/glossary/georeferencing/accuracy-class.md":zo,"/src/glossary/georeferencing/apriltag.md":Eo,"/src/glossary/georeferencing/aruco-marker.md":Do,"/src/glossary/georeferencing/atmospheric-refraction.md":Co,"/src/glossary/georeferencing/coordinate-reference-system.md":Ro,"/src/glossary/georeferencing/copernicus-dem.md":$o,"/src/glossary/georeferencing/focal-height-correlation.md":Io,"/src/glossary/georeferencing/gauge-freedom.md":Po,"/src/glossary/georeferencing/geodesic-distance.md":Bo,"/src/glossary/georeferencing/georeferencing.md":qo,"/src/glossary/georeferencing/ground-control-point.md":Oo,"/src/glossary/georeferencing/normalized-residual.md":Lo,"/src/glossary/georeferencing/reference-dem-hold.md":Fo,"/src/glossary/georeferencing/scale-bar.md":jo,"/src/glossary/georeferencing/sentinel-2.md":No,"/src/glossary/georeferencing/vertical-datum.md":Go,"/src/glossary/products/3d-tiles.md":Ho,"/src/glossary/products/cloud-distance.md":Wo,"/src/glossary/products/cloud-optimized-geotiff.md":Vo,"/src/glossary/products/contour-lines.md":Uo,"/src/glossary/products/copc.md":Xo,"/src/glossary/products/dem-coregistration.md":Zo,"/src/glossary/products/dem-of-difference.md":Ko,"/src/glossary/products/digital-elevation-model.md":Yo,"/src/glossary/products/elevation-profile.md":Qo,"/src/glossary/products/gap-interpolation.md":Jo,"/src/glossary/products/ground-classification.md":e0,"/src/glossary/products/level-of-detail.md":t0,"/src/glossary/products/main-product.md":a0,"/src/glossary/products/mesh-decimation.md":r0,"/src/glossary/products/mesh-smoothing.md":n0,"/src/glossary/products/mesh.md":s0,"/src/glossary/products/multiband-blending.md":i0,"/src/glossary/products/orthophoto.md":o0,"/src/glossary/products/point-classes.md":l0,"/src/glossary/products/seam-levelling.md":h0,"/src/glossary/products/seamline.md":c0,"/src/glossary/products/terrain-derivatives.md":d0,"/src/glossary/products/texture-atlas.md":u0,"/src/glossary/products/view-selection.md":m0,"/src/glossary/products/volume-cut-fill.md":p0}),e=new Map;for(const[t,r]of Object.entries(a))try{const n=b0(r,t);e.set(n.id,n)}catch(n){console.warn(`[glossary] skipping ${t}: ${n.message}`)}return Da=e,e}function wr(){return{async:!1,breaks:!1,extensions:null,gfm:!0,hooks:null,pedantic:!1,renderer:null,silent:!1,tokenizer:null,walkTokens:null}}var xt=wr();function rs(a){xt=a}var gt={exec:()=>null};function ut(a){let e=[];return t=>{let r=Math.max(0,Math.min(3,t-1)),n=e[r];return n||(n=a(r),e[r]=n),n}}function q(a,e=""){let t=typeof a=="string"?a:a.source,r={replace:(n,s)=>{let o=typeof s=="string"?s:s.source;return o=o.replace(U.caret,"$1"),t=t.replace(n,o),r},getRegex:()=>new RegExp(t,e)};return r}var Xa=((a="")=>{try{return!!new RegExp("(?<=1)(?<!1)"+a)}catch{return!1}})(),ns="^ *([^\\n ].*)\\n {0,3}((?:\\| *)?:?-+:? *(?:\\| *:?-+:? *)*(?:\\| *)?)",U={codeRemoveIndent:/^(?: {0,3}\t| {1,4})/gm,listInterruptsParagraph:/^ {0,3}(?:[*+-]|0{0,8}1[.)])[ \t]+[^ \t\n]/,outputLinkReplace:/\\([\[\]])/g,indentCodeCompensation:/^( {1,3})(?:`{3}|~{3})/,beginningSpace:/^[ \t]{1,3}/,endingHash:/#$/,startingSpaceChar:/^ /,endingSpaceChar:/ $/,endingSpaceTabChar:/[ \t]$/,nonSpaceChar:/[^ ]/,newLineCharGlobal:/\n/g,tabCharGlobal:/\t/g,leadingSpaceTab:/^[ \t]+/,multipleSpaceGlobal:/\s+/g,multipleSpaceTabGlobal:/[ \t\r\n]+/g,blankLine:/^[ \t]*$/,doubleBlankLine:/\n[ \t]*\n[ \t]*$/,textIndentedContinuation:/^(?:\n(?: {4}| {0,3}\t)[ \t]*[^ \t\n][^\n]*)+/,blockquoteStart:/^ {0,3}>/,blockquoteSetextReplace:/\n {0,3}((?:=+|-+)[ \t]*)(?=\n|$)/g,blockquoteSetextReplace2:/^ {0,3}>[ \t]?/gm,blockquoteMarkerWhitespace:/^( {0,3}>)(\t[ \t]*)/gm,blockquoteFenceOpen:/^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/,blockquoteFenceClose:/^ {0,3}(`{3,}|~{3,})[ \t]*$/,blockquoteListItemStart:/^ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)/,nestedBlockMarker:/^ {0,3}(?:(?:[*+-]|\d{1,9}[.)])(?: |$)|> ?)/,listSetextUnderline:/^ {0,3}(?:=+|-+)[ \t]*$/,listReplaceNesting:/^ {1,4}(?=( {4})*[^ ])/g,listIsTask:/^\[[ xX]\][ \t]+\S/,listReplaceTask:/^\[[ xX]\][ \t]+/,listTaskCheckbox:/\[[ xX]\]/,anyLine:/\n.*\n/,hrefBrackets:/^<(.*)>$/,tableHeader:new RegExp(ns+"(?:\\n|$)"),tableDelimiter:/[:|]/,tableContent:/[^ \t\r\n]/,tableAlignChars:/^\||\| *$/g,tableRowBlankLine:/\n[ \t]*$/,tableAlignRight:/^ *-+: *$/,tableAlignCenter:/^ *:-+: *$/,tableAlignLeft:/^ *:-+ *$/,startATag:/^<a /i,endATag:/^<\/a>/i,startPreScriptTag:/^<(pre|code|kbd|script)(\s|>)/i,endPreScriptTag:/^<\/(pre|code|kbd|script)(\s|>)/i,startAngleBracket:/^</,endAngleBracket:/>$/,pedanticHrefTitle:/^([^'"]*[^\s])\s+(['"])(.*)\2/,unicodeAlphaNumeric:/[\p{L}\p{N}]/u,numericCharacterReference:/&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));/,numericCharacterReferenceOrAmpersand:/&#(?:(\d{1,7})|[Xx]([A-Fa-f0-9]{1,6}));|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,escapeTest:/[&<>"']/,escapeReplace:/[&<>"']/g,escapeTestNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/,escapeReplaceNoEncode:/[<>"']|&(?!(#\d{1,7}|#[Xx][a-fA-F0-9]{1,6}|\w+);)/g,caret:/(^|[^\[])\^/g,percentDecode:/%25/g,findPipe:/\|/g,splitPipe:/ \|/,slashPipe:/\\\|/g,carriageReturn:/\r\n|\r/g,spaceLine:/^ +$/gm,notSpaceStart:/^\S*/,endingNewline:/\n$/,listItemRegex:a=>new RegExp(`^( {0,3}${a})((?:[	 ][^\\n]*)?(?:\\n|$))`),nextBulletRegex:ut(a=>new RegExp(`^ {0,${a}}(?:[*+-]|\\d{1,9}[.)])((?:[ 	][^\\n]*)?(?:\\n|$))`)),hrRegex:ut(a=>new RegExp(`^ {0,${a}}((?:-[ 	]*){3,}|(?:_[ 	]*){3,}|(?:\\*[ 	]*){3,})(?:\\n+|$)`)),fencesBeginRegex:ut(a=>new RegExp(`^ {0,${a}}(?:\`{3,}(?=[^\`\\n]*(?:\\n|$))|~~~)`)),headingBeginRegex:ut(a=>new RegExp(`^ {0,${a}}#{1,6}(?:[ \\t\\n]|$)`)),pedanticHeadingBeginRegex:ut(a=>new RegExp(`^ {0,${a}}#`)),htmlBeginRegex:ut(a=>new RegExp(`^ {0,${a}}(?:</?(?:${xr})(?:[ \\t]+|\\n|$|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)`,"i")),blockquoteBeginRegex:ut(a=>new RegExp(`^ {0,${a}}>`)),nestedContainerMarkers:/^(?: {0,3}(?:(?:[*+-]|\d{1,9}[.)])[ \t]+|>[ \t]?))+/,listTextInterrupt:/^(?:[><]|#{1,6}(?:[ \t]|$)|```|~~~|(?:[*+-]|\d{1,9}[.)])(?:[ \t]|$)|(?:=+|-+)[ \t]*$|(?:[-*_][ \t]*){3,}$)|\|/},M0=/^(?:[ \t]*(?:\n|$))+/,_0=/^((?: {4}| {0,3}\t)[^\n]+(?:\n(?:[ \t]*(?:\n|$))*)?)+/,z0=/^ {0,3}(`{3,}(?=[^`\n]*(?:\n|$))|~{3,})([^\n]*)(?:\n|$)(?:|([\s\S]*?)(?:\n|$))(?: {0,3}(?:(?=`)\1`*|(?=~)\1~*)[ \t]*(?=\n|$)|$)/,Vt=/^ {0,3}((?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/,E0=/^ {0,3}(#{1,6})(?=[ \t\n]|$)(.*)(?:\n+|$)/,Ut=/ {0,3}#{1,6}(?:[ \t\n]|$)/,yr=/ {0,3}(?:[*+-]|\d{1,9}[.)])/,xr="address|article|aside|base|basefont|blockquote|body|caption|center|col|colgroup|dd|details|dialog|dir|div|dl|dt|fieldset|figcaption|figure|footer|form|frame|frameset|h[1-6]|head|header|hr|html|iframe|legend|li|link|main|menu|menuitem|meta|nav|noframes|ol|optgroup|option|p|param|search|section|summary|table|tbody|td|tfoot|th|thead|title|tr|track|ul",Xt=q(" {0,3}(?:</?(?:tag)(?:[ \\t]+|\\n|/?>)|<(?:(?:script|pre|style|textarea)(?:[\\s>]|$)|!--)|<\\?|<![A-Za-z]|<!\\[CDATA\\[)").replace("tag",xr).getRegex(),ss=/^(?!bull |blockCode|fences|blockquote|heading|html|table)((?:.|\n(?![ \t]*\n|bull |fences|blockquote|heading|hr|html|table))+?)\n {0,3}(=+|-+)[ \t]*(?:\n+|$)/,is=a=>q(ss).replace(/bull/g,yr).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,a).replace(/hr/g,/ {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/\|table/g,"").replace(/html/g,Xt).getRegex(),an=is(Ut),rn=q(ss).replace(/bull/g,yr).replace(/blockCode/g,/(?: {4}| {0,3}\t)/).replace(/fences/g,/ {0,3}(?:`{3,}(?=[^`\n]*(?:\n|$))|~{3,})/).replace(/blockquote/g,/ {0,3}>/).replace(/heading/g,Ut).replace(/hr/g,/ {0,3}(?:(?:-[\t ]*){3,}|(?:_[ \t]*){3,}|(?:\*[ \t]*){3,})(?:\n+|$)/).replace(/table/g,/ {0,3}\|?(?:[:\- ]*\|)+[\:\- ]*\n/).replace(/html/g,Xt).getRegex(),kr=/^([^\n]+(?:\n(?!hr|heading|lheading|blockquote|fences|list|html|table|[ \t]+\n)[^\n]+)*)/,D0=/^[^\n]+/,Sr=/(?!\s*\])(?:\\[\s\S]|[^\[\]\\\n]|\n(?![ \t]*\n))+/,C0=q(/^ {0,3}\[(label)\]: *(?:\n[ \t]*)?([^<\s][^\s]*|<(?:\\.|[^\n<>\\])*>)(?:(?: +(?:\n[ \t]*)?| *\n[ \t]*)(title))? *(?:\n+|$)/).replace("label",Sr).replace("title",/(?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\\n]|\n(?!\n))*'|\((?:\\[\s\S]|[^()\\])*\))/).getRegex(),R0=q(/^(bull)([ \t][^\n]*?)?(?:\n|$)/).replace(/bull/g,yr).getRegex(),Ar=/<!--(?:-?>|[\s\S]*?(?:-->|$))/,$0=q("^ {0,3}(?:<(script|pre|style|textarea)(?:[\\s>]|$)[\\s\\S]*?(?:</\\1>[^\\n]*\\n*|$)|comment[^\\n]*(\\n+|$)|<\\?[\\s\\S]*?(?:\\?>[^\\n]*\\n*|$)|<![A-Z][\\s\\S]*?(?:>[^\\n]*\\n*|$)|<!\\[CDATA\\[[\\s\\S]*?(?:\\]\\]>[^\\n]*\\n*|$)|</?(tag)(?:[ \\t]+|\\n|/?>|$)[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|<(?!(?:script|pre|style|textarea)(?![a-z0-9-]))([a-z][a-z0-9-]*)(?:attribute)*?[ \\t]*/?>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$)|</[a-z][a-z0-9-]*\\s*>(?=[ \\t]*(?:\\n|$))[\\s\\S]*?(?:(?:\\n[ 	]*)+\\n|$))","i").replace("comment",Ar).replace("tag",xr).replace("attribute",/[ \t]+[a-zA-Z:_][\w.:-]*(?:[ \t]*=[ \t]*"[^"\n]*"|[ \t]*=[ \t]*'[^'\n]*'|[ \t]*=[ \t]*[^\s"'=<>`]+)?/).getRegex(),Tr=(a,e=Ut)=>q(kr).replace("hr",Vt).replace("heading",e).replace("|lheading","").replace("|table","").replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list",a).replace("html",Xt).getRegex(),I0=Tr(U.listInterruptsParagraph),os=/ {0,3}(?:[*+-]|\d{1,9}[.)])(?:[ \t]|\n|$)/,P0=Tr(os),nn=/ {0,3}> ?(?:(?!blank)(paragraph)|[^\n]*)(?:\n|$)/,ls=a=>q(/^(first)(?:next)*/).replace("first",q(nn).replace("blank",/[ \t]*(?:\n|$)| {4}/).getRegex()).replace("next",q(nn).replace("blank",/[ \t]*(?:\n|$)/).getRegex()).replace(/paragraph/g,a).getRegex(),B0=ls(P0),Mr={blockquote:B0,code:_0,def:C0,fences:z0,heading:E0,hr:Vt,html:$0,lheading:an,lheadingAfterDef:q(an).replace("(?: {4}| {0,3}\\t)|","").getRegex(),list:R0,newline:M0,paragraph:I0,table:gt,text:D0},q0=q(ns+"(?:\\n((?:(?! *\\n|hr|heading|blockquote|code|fences|list|html).*(?:\\n|$))*)\\n*|$)").replace("hr",Vt).replace("heading",Ut).replace("blockquote"," {0,3}>").replace("code","(?: {4}| {0,3}	)[^\\n]").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list"," {0,3}(?:[*+-]|0{0,8}1[.)])[ \\t]").replace("html",Xt).getRegex(),O0={...Mr,lheading:rn,lheadingAfterDef:q(rn).replace("(?: {4}| {0,3}\\t)|","").getRegex(),table:q0,paragraph:q(kr).replace("hr",Vt).replace("heading",Ut).replace("|lheading","").replace("table",U.tableHeader).replace("blockquote"," {0,3}>").replace("fences"," {0,3}(?:`{3,}(?=[^`\\n]*(?:\\n|$))|~~~)[^\\n]*(?:\\n|$)").replace("list",U.listInterruptsParagraph).replace("html",Xt).getRegex()},hs=/ {0,3}#{1,6}(?:\s|$)/,L0=is(hs),F0={...Mr,blockquote:ls(Tr(os,hs)),html:q(`^ *(?:comment(?: *\\n|\\s*$)|<(tag)[\\s\\S]+?</\\1>(?: *\\n{2,}|\\s*$)|<tag(?:"[^"]*"|'[^']*'|\\s[^'"/>\\s]*)*?/?>(?: *\\n{2,}|\\s*$))`).replace("comment",Ar).replace(/tag/g,"(?!(?:a|em|strong|small|s|cite|q|dfn|abbr|data|time|code|var|samp|kbd|sub|sup|i|b|u|mark|ruby|rt|rp|bdi|bdo|span|br|wbr|ins|del|img)\\b)\\w+(?!:|[^\\w\\s@]*@)\\b").getRegex(),def:/^ *\[([^\]]+)\]: *<?([^\s>]+)>?(?: +(["(][^\n]+[")]))? *(?:\n+|$)/,heading:/^(#{1,6})(.*)(?:\n+|$)/,fences:gt,lheading:/^(.+?)\n {0,3}(=+|-+) *(?:\n+|$)/,paragraph:q(kr).replace("hr",Vt).replace("heading",` *#{1,6} *[^
]`).replace("|table","").replace("blockquote"," {0,3}>").replace("|fences","").replace("|list","").replace("|html","").replace("|tag","").replace("lheading",L0).getRegex()},j0=/^\\([!"#$%&'()*+,\-./:;<=>?@\[\]\\^_`{|}~])/,N0=/^(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/,cs=/^( {2,}|\\)\n(?!\s*$)[ \t]*/,G0=/^(`+|[^`])(?:(?= {2,}\n)|[\s\S]*?(?:(?=[\\<!\[`*_]|\b_|$)|[^ ](?= {2,}\n)))/,Ge=/[\p{P}\p{S}]/u,Ct=/[\s\p{P}\p{S}]/u,Rt=/[^\s\p{P}\p{S}]/u,H0=q(/^((?![*_])punctSpace)/,"u").replace(/punctSpace/g,Ct).getRegex(),W0=/[\p{Pi}\p{Ps}"']/u,ds=/(?!~)[\p{P}\p{S}]/u,V0=/(?!~)[\s\p{P}\p{S}]/u,U0=/(?:[^\s\p{P}\p{S}]|~)/u,X0=q(/link|precode-code|html/,"g").replace("link",/\[(?:[^\[\]`]|(?<a>`+)[^`]+\k<a>(?!`))*?\]\((?:\\[\s\S]|[^\\\(\)]|\((?:\\[\s\S]|[^\\\(\)])*\))*\)/).replace("precode-",Xa?"(?<!`)()":"(^^|[^`])").replace("code",/(?<b>`+)[^`]+\k<b>(?!`)/).replace("html",/<(?! )[^<>]*?>/).getRegex(),us=/^(?:\*+(?:((?!\*)punct)|([^\s*]))?)|^_+(?:((?!_)punct)|([^\s_]))?/,Z0=q(us,"u").replace(/punct/g,Ge).getRegex(),K0=q(us,"u").replace(/punct/g,ds).getRegex(),Y0=/^(?:\*+(?:((?!\*)(?!openQuote)punct)|([^\s*]))?)|^_+(?:((?!_)(?!openQuote)punct)|([^\s_]))?/,Q0=q(Y0,"u").replace(/openQuote/g,W0).replace(/punct/g,Ge).getRegex(),ms="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)punctSpace(\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|notPunctSpace(\\*+)(?=notPunctSpace)",J0=q(ms,"gu").replace(/notPunctSpace/g,Rt).replace(/punctSpace/g,Ct).replace(/punct/g,Ge).getRegex(),el=q(ms,"gu").replace(/\(\?=\[\\s\]\|\$\)/g,"(?=~*(?:[\\s]|$))").replace(/\(\?=punctSpace\|\$\)/g,"(?=~*(?:punctSpace|$))").replace(/\(\?=notPunctSpace\)/g,`(?=~*${Rt.source})`).replace(/\(\?=punct\)/g,"(?=~*punct)").replace(/notPunctSpace/g,U0).replace(/punctSpace/g,V0).replace(/punct/g,ds).getRegex(),tl="^[^_*]*?__[^_*]*?\\*[^_*]*?(?=__)|[^*]+(?=[^*])|(?!\\*)punct(\\*+)(?=[\\s]|$)|notPunctSpace(\\*+)(?!\\*)(?=punctSpace|$)|(?!\\*)[\\s](\\*+)(?=notPunctSpace)|[\\s](\\*+)(?!\\*)(?=punct)|(?!\\*)punct(\\*+)(?!\\*)(?=punct)|(?:(?!\\*)punct|notPunctSpace)(\\*+)(?!\\*)(?=notPunctSpace)",al=q(tl,"gu").replace(/notPunctSpace/g,Rt).replace(/punctSpace/g,Ct).replace(/punct/g,Ge).getRegex(),rl=q("^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)punctSpace(_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)","gu").replace(/notPunctSpace/g,Rt).replace(/punctSpace/g,Ct).replace(/punct/g,Ge).getRegex(),nl="^[^_*]*?\\*\\*[^_*]*?_[^_*]*?(?=\\*\\*)|[^_]+(?=[^_])|(?!_)punct(_+)(?=[\\s]|$)|notPunctSpace(_+)(?!_)(?=punctSpace|$)|(?!_)[\\s](_+)(?=notPunctSpace)|[\\s](_+)(?!_)(?=punct)|(?!_)punct(_+)(?!_)(?=punct)|(?:(?!_)punct|notPunctSpace)(_+)(?!_)(?=notPunctSpace)",sl=q(nl,"gu").replace(/notPunctSpace/g,Rt).replace(/punctSpace/g,Ct).replace(/punct/g,Ge).getRegex(),il=q(/^~~?(?:((?!~)punct)|[^\s~])/,"u").replace(/punct/g,Ge).getRegex(),ol="^[^~]+(?=[^~])|(?!~)punct(~~?)(?=[\\s]|$)|notPunctSpace(~~?)(?!~)(?=punctSpace|$)|(?!~)punctSpace(~~?)(?=notPunctSpace)|[\\s](~~?)(?!~)(?=punct)|(?!~)punct(~~?)(?!~)(?=punct)|notPunctSpace(~~?)(?=notPunctSpace)",ll=q(ol,"gu").replace(/notPunctSpace/g,Rt).replace(/punctSpace/g,Ct).replace(/punct/g,Ge).getRegex(),hl=q(/\\(punct)/,"gu").replace(/punct/g,Ge).getRegex(),cl=q(/(`+)(?:[^`]|[^`][\s\S]*?[^`])\1(?!`)|`+|\\(punct)/,"gu").replace(/punct/g,Ge).getRegex(),dl=q(/^<(scheme:[^ \x00-\x1f<>]*|email)>/).replace("scheme",/[a-zA-Z][a-zA-Z0-9+.-]{1,31}/).replace("email",/[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+(@)[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+(?![-_])/).getRegex(),ul=q(Ar).replace("(?:-->|$)","-->").getRegex(),ml=q("^comment|^</[a-zA-Z][a-zA-Z0-9-]*\\s*>|^<[a-zA-Z][a-zA-Z0-9-]*(?:attribute)*?\\s*/?>|^<\\?[\\s\\S]*?\\?>|^<![a-zA-Z]+\\s[\\s\\S]*?>|^<!\\[CDATA\\[[\\s\\S]*?\\]\\]>").replace("comment",ul).replace("attribute",/\s+[a-zA-Z:_][\w.:-]*(?:\s*=\s*"[^"]*"|\s*=\s*'[^']*'|\s*=\s*[^\s"'=<>`]+)?/).getRegex(),ps=/\[(?:\\[\s\S]|[^\[\]\\])*\]/,ua=q(/(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\])|[^\[\]\\`])*?/).replace("brackets",ps).getRegex(),va=/\\[^ \t\n\x00-\x1f]|\\(?=[ \t\n])|[^ \t\n\x00-\x1f\\()]/,pl=q(/\((?:char)*\)/).replace("char",va).getRegex(),fl=q(/\((?:char|p1)*\)/).replace("char",va).replace("p1",pl).getRegex(),gl=q(/\((?:char|p2)*\)/).replace("char",va).replace("p2",fl).getRegex(),vl=q(/(?!<)(?:char|p3)+/).replace("char",va).replace("p3",gl).getRegex(),bl=q(/^!?\[(label)\]\([ \t\n]*(href)(?:(?:[ \t]+(?:\n[ \t]*)?|\n[ \t]*)(title))?[ \t\n]*\)/).replace("label",ua).replace("href",q(/<(?:\\.|[^\n<>\\])*>|bareHref|(?=\))/).replace("bareHref",vl).getRegex()).replace("title",/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\((?:\\[\s\S]|[^()\\])*\)/).getRegex(),wl=q(/^!?\[(label)\]\[(ref)\]/).replace("label",ua).replace("ref",Sr).getRegex(),yl=q(/^!?\[(ref)\](?:\[\])?/).replace("ref",Sr).getRegex(),sn=/(?!\s*\])(?:\\[\s\S]|[^\[\]\\]){1,999}/,xl=q(/(?:[^\[\]\\`]*(?:\[(?:brackets|\\[\s\S]|[^\[\]\\])*\]|\\[\s\S]|`+(?!`)[^`]*?`+(?!`)|``+(?=\]))){0,999}?[^\[\]\\`]*?/).replace("brackets",ps).getRegex(),kl=q("reflink|nolink(?!\\()","g").replace("reflink",q(/^!?\[(label)\]\[(ref)\]/).replace("label",xl).replace("ref",sn).getRegex()).replace("nolink",q(/^!?\[(ref)\](?:\[\])?/).replace("ref",sn).getRegex()).getRegex(),on=/[hH][tT][tT][pP][sS]?|[fF][tT][pP]/,Sl=/[A-Za-z0-9._+-]+@[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/,Al=q(/(?:mailto:email|xmpp:email(?:\/[A-Za-z0-9@.]+)?)/).replace(/email/g,Sl).getRegex(),_r={_backpedal:gt,anyPunctuation:hl,anyPunctuationOutsideCode:cl,autolink:dl,blockSkip:X0,br:cs,code:N0,del:gt,delLDelim:gt,delRDelim:gt,emStrongLDelim:Z0,emStrongRDelimAst:J0,emStrongRDelimUnd:rl,escape:j0,link:bl,nolink:yl,punctuation:H0,reflink:wl,reflinkSearch:kl,tag:ml,text:G0,url:gt},Tl={..._r,emStrongLDelim:Q0,emStrongRDelimAst:al,emStrongRDelimUnd:sl,link:q(/^!?\[(label)\]\((.*?)\)/).replace("label",ua).getRegex(),reflink:q(/^!?\[(label)\]\s*\[([^\]]*)\]/).replace("label",ua).getRegex()},Za={..._r,emStrongRDelimAst:el,emStrongLDelim:K0,delLDelim:il,delRDelim:ll,url:q(/^emailProtocol|^((?:protocol):\/\/|www\.)(?:[a-zA-Z0-9\-]+\.?)+[^\s<]*|^email/).replace("emailProtocol",Al).replace("protocol",on).replace("email",/[A-Za-z0-9._+-]+(@)[a-zA-Z0-9-_]+(?:\.[a-zA-Z0-9-_]*[a-zA-Z0-9])+(?![\w-])/).getRegex(),_backpedal:/(?:[^?!.,:;*_'"~()&]+|\([^)]*\)|&(?![a-zA-Z0-9]+;$)|[?!.,:;*_'"~)]+(?!$))+/,del:/^(~~?)(?=[^\s~])((?:\\[\s\S]|[^\\])*?(?:\\[\s\S]|[^\s~\\]))\1(?=[^~]|$)/,text:q(/^(?:[A-Za-z0-9.+-]+(?=@)|[^a-zA-Z0-9](?=emailProtocol)|(`+|~+|[^`~])(?:(?=[`~])|(?= {2,}\n)|(?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@)|[\s\S]*?(?:(?=[\\<!\[`*~_]|\b_|protocolStart(?:protocol):\/\/|wwwStart|$)|[^ ](?= {2,}\n)|[^a-zA-Z0-9](?=emailProtocol)|[^a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-](?=[a-zA-Z0-9.!#$%&'*+\/=?_`{\|}~-]+@))))/).replace("protocolStart",Xa?"(?<![a-zA-Z])":"").replace("protocol",on).replace(/emailProtocol/g,/(?:mailto|xmpp):/).replace("wwwStart",Xa?"(?<![^\\s*_~(])www\\.":"www\\.").getRegex()},Ml={...Za,br:q(cs).replace("{2,}","*").getRegex(),text:q(Za.text).replace("\\b_","\\b_| {2,}\\n").replace(/\{2,\}/g,"*").getRegex()},ta={normal:Mr,gfm:O0,pedantic:F0},Bt={normal:_r,gfm:Za,breaks:Ml,pedantic:Tl},_l={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},ln=a=>_l[a];function ge(a,e){if(e){if(U.escapeTest.test(a))return a.replace(U.escapeReplace,ln)}else if(U.escapeTestNoEncode.test(a))return a.replace(U.escapeReplaceNoEncode,ln);return a}function zl(a){return U.numericCharacterReference.test(a)?a.replace(U.numericCharacterReferenceOrAmpersand,(e,t,r)=>{if(t===void 0&&r===void 0)return"&amp;";let n=t===void 0?Number.parseInt(r,16):Number.parseInt(t,10);return n===0||n>1114111||n>=55296&&n<=57343?"�":n===38?"&amp;":String.fromCodePoint(n)}):a}function hn(a){try{a=encodeURI(a).replace(U.percentDecode,"%")}catch{return null}return a}function Ca(a,e){let t=a.replace(U.findPipe,(s,o,h)=>{let c=!1,m=o;for(;--m>=0&&h[m]==="\\";)c=!c;return c?"|":" |"}),r=t.split(U.splitPipe),n=0;if(U.tableContent.test(r[0])||r.shift(),r.length>0&&!U.tableContent.test(r[r.length-1])&&r.pop(),e)if(r.length>e)r.splice(e);else for(;r.length<e;)r.push("");for(;n<r.length;n++){let s=r[n],o=s.search(U.tableContent);if(o===-1){r[n]="";continue}let h=s.length;for(;!U.tableContent.test(s[h-1]);)h--;r[n]=s.slice(o,h).replace(U.slashPipe,"|")}return r}function Xe(a,e,t){let r=a.length;if(r===0)return"";let n=0;for(;n<r&&a.charAt(r-n-1)===e;)n++;return a.slice(0,r-n)}function cn(a){let e=a.split(`
`),t=e.length-1;for(;t>=0&&U.blankLine.test(e[t]);)t--;return e.length-t<=2?a:e.slice(0,t+1).join(`
`)}function ma(a,e=!1){let t=e?U.multipleSpaceGlobal:U.multipleSpaceTabGlobal;return a.trim().replace(t," ").toLowerCase().toUpperCase().toLowerCase()}function dn(a,e){if(a.indexOf(e[0])===-1&&a.indexOf(e[1])===-1)return-1;let t=0;for(let r=0;r<a.length;r++)if(a[r]==="\\")r++;else if(a[r]===e[0])t++;else if(a[r]===e[1]&&(t--,t<0))return r;return t>0?-2:-1}var _t=new WeakMap;function zr(a){let e={"*":-1,_:-1},t=-1,r=a.length;for(let n=0;n<r;n++){let s=a[n];if(s!=="*"&&s!=="_"&&s!=="~")continue;let o=n===0?`
`:a[n-1],h=n+1;for(;h<r&&a[h]===s;)h++;o!==" "&&o!=="	"&&o!==`
`&&o!=="\r"&&o!=="\f"&&(s==="~"?t=n:e[s]=n),n=h-1}return{maskedSrc:a,lastPossibleEmStrongCloserIndex:e,lastPossibleDelCloserIndex:t}}function El(a,e){let t=zr(e),r=_t.get(a);r?r.push(t):_t.set(a,[t])}function Dl(a){let e=_t.get(a);e&&(e.pop(),e.length===0&&_t.delete(a))}function fs(a,e,t){var n;let r=(n=_t.get(a))==null?void 0:n.at(-1);return r&&r.maskedSrc===e?r.lastPossibleEmStrongCloserIndex[t]:zr(e).lastPossibleEmStrongCloserIndex[t]}function gs(a,e){var r;let t=(r=_t.get(a))==null?void 0:r.at(-1);return t&&t.maskedSrc===e?t.lastPossibleDelCloserIndex:zr(e).lastPossibleDelCloserIndex}function qt(a,e=0){let t=e,r="";for(let n of a)if(n==="	"){let s=4-t%4;r+=" ".repeat(s),t+=s}else r+=n,t++;return r}function Cl(a){let e,t=!1;return a.map(r=>{var m,p;if(t)return r;let{depth:n,expanded:s,keptIndent:o,content:h}=Rl(r,(e==null?void 0:e.depth)??1/0);if((e==null?void 0:e.depth)!==n&&(e=void 0),e){let f=(m=U.blockquoteFenceClose.exec(h))==null?void 0:m[1];return!f||f[0]!==e.marker[0]||f.length<e.marker.length?o:(e=void 0,s)}if(t=U.blockquoteListItemStart.test(h),t)return r;let c=(p=U.blockquoteFenceOpen.exec(h))==null?void 0:p[1];return c&&(e={marker:c,depth:n}),s}).join(`
`)}function Rl(a,e){let t=0,r=0,n=0,s=0,o="";for(;n<e;){let p=t,f=r;for(;a[p]===" "||a[p]==="	";)f+=un(a[p],f),p++;if(a[p]!==">"||f-s>3)break;o+=" ".repeat(f-r)+">",n++,t=p+1,r=f+1,s=a[t]===" "||a[t]==="	"?r+1:r}if(n===0)return{depth:n,expanded:a,keptIndent:a,content:a};let h="",c="";for(;(a[t]===" "||a[t]==="	")&&r<s+4;){let p=un(a[t],r);h+=" ".repeat(p),c+=r<s&&p>1?" ".repeat(p):a[t],r+=p,t++}let m=a.slice(t);return{depth:n,expanded:o+h+m,keptIndent:o+c+m,content:" ".repeat(Math.max(0,r-s))+m}}function un(a,e){return a==="	"?4-e%4:1}function $l(a,e){let t="";for(let r=0;r<a.length;r++){if(a[r]==="`"){let n=e.inline.code.exec(a.slice(r));if(n){t+=n[0],r+=n[0].length-1;continue}}if(a[r]==="\\"&&(a[r+1]==="["||a[r+1]==="]")){t+=a[r+1],r++;continue}t+=a[r]}return t}function mn(a,e,t,r,n){let s=e.href,o=e.title||null,h=$l(a[1],n),c=a[0].charAt(0)==="!",m=r.state.inLink,p=r.state.linkEmitted,f=r.state.inRawBlock;r.state.inLink=!0,r.state.linkEmitted=!1;let x=r.inlineTokens(h),b=r.state.linkEmitted;if(r.state.linkEmitted=p,r.state.inLink=m,!c){if(b){r.state.inRawBlock=f;return}r.state.linkEmitted=!0}return{type:c?"image":"link",raw:t,href:s,title:o,text:h,tokens:x}}function Il(a,e,t,r){let n=a.match(t.other.indentCodeCompensation);if(n===null)return e;let s=n[1].length;return e.split(`
`).map(o=>{let h=o.match(t.other.beginningSpace);if(h===null)return o;let[c]=h,m=c.indexOf("	");if(m!==-1&&m<s){if(r)return" ".repeat(4-s)+o.slice(m+1);if(a[s]==="~")return o}return o.slice(Math.min(c.length,s))}).join(`
`)}function pn(a,e,t){let r=a,n;for(;!e.test(r)&&(n=t.other.nestedBlockMarker.exec(r));)r=r.slice(n[0].length);return r}function fn(a,e,t,r){if(!e.includes("<"))return!1;for(let n=0;n<e.length;n++){if(e[n]==="\\"){n++;continue}if(e[n]==="`"){let h=r.inline.code.exec(e.slice(n));if(h){n+=h[0].length-1;continue}}if(e[n]!=="<")continue;let s=a.slice(t+n),o=r.inline.tag.exec(s)||r.inline.autolink.exec(s);if(o){if(o[0].length>e.length-n)return!0;n+=o[0].length-1}}return!1}var bt=class{constructor(a){K(this,"options");K(this,"rules");K(this,"lexer");this.options=a||xt}space(a){let e=this.rules.block.newline.exec(a);if(e&&e[0].length>0)return{type:"space",raw:e[0]}}code(a){var t,r;if(!this.options.pedantic&&((r=(t=this.lexer)==null?void 0:t.state.lastToken)==null?void 0:r.type)==="def")return;let e=this.rules.block.code.exec(a);if(e){let n=this.options.pedantic?e[0]:cn(e[0]),s=n.replace(this.rules.other.codeRemoveIndent,"");return{type:"code",raw:n,codeBlockStyle:"indented",text:s}}}fences(a){let e=this.rules.block.fences.exec(a);if(e){let t=e[0],r=Il(t,e[3]||"",this.rules,this.lexer.state.top&&!this.lexer.state.inBlockquote);e[3]!==void 0&&(r===""||r.endsWith(`
`))&&(r+=`
`);let n=e[2];if(n){let s=0,o=n.length;for(;s<o&&(n[s]===" "||n[s]==="	");)s++;for(;o>s&&(n[o-1]===" "||n[o-1]==="	");)o--;n=n.slice(s,o).replace(this.rules.inline.anyPunctuation,"$1")}return{type:"code",raw:t,lang:n,text:r}}}heading(a){let e=this.rules.block.heading.exec(a);if(e){let t=e[2].trim();if(this.rules.other.endingHash.test(t)){let r=Xe(t,"#");(this.options.pedantic||!r||this.rules.other.endingSpaceTabChar.test(r))&&(t=r.trim())}return{type:"heading",raw:Xe(e[0],`
`),depth:e[1].length,text:t,tokens:this.lexer.inline(t)}}}hr(a){let e=this.rules.block.hr.exec(a);if(e)return{type:"hr",raw:Xe(e[0],`
`)}}blockquote(a){let e=this.rules.block.blockquote.exec(a);if(e){let t=Xe(e[0],`
`).split(`
`),r="",n="",s=[];for(;t.length>0;){let o=!1,h=[],c;for(c=0;c<t.length;c++)if(this.rules.other.blockquoteStart.test(t[c]))h.push(t[c]),o=!0;else if(!o)h.push(t[c]);else break;t=t.slice(c);let m=h.join(`
`),p=(this.lexer.state.top&&!this.lexer.state.inBlockquote&&m.includes("	")?Cl(h):m).replace(this.rules.other.blockquoteMarkerWhitespace,(D,M,C)=>C.startsWith(" ")?M+" "+C.slice(1):M+qt(C,M.length)).replace(this.rules.other.blockquoteSetextReplace,`
    $1`).replace(this.rules.other.blockquoteSetextReplace2,"");r=r?`${r}
${m}`:m,n=n?`${n}
${p}`:p;let f=this.lexer.state.top,x=this.lexer.state.inBlockquote,b=this.lexer.state.lastToken;if(this.lexer.state.top=!0,this.lexer.state.inBlockquote=!0,this.lexer.blockTokens(p,s,!0),this.lexer.state.top=f,this.lexer.state.inBlockquote=x,t.length===0)break;let y=s.length-1;for(;!this.options.pedantic&&y>=0&&s[y].type==="space";)y--;let k=s[y],S=s.slice(y+1).map(D=>D.raw).join("");if((k==null?void 0:k.type)==="code"||(k==null?void 0:k.type)==="heading"||(k==null?void 0:k.type)==="hr"||(k==null?void 0:k.type)==="html"||(k==null?void 0:k.type)==="table")break;if((k==null?void 0:k.type)==="blockquote"){let D=k,M=t.join(`
`),C=D.raw+S+`
`+M.replace(this.rules.other.blockquoteSetextReplace2,"");this.lexer.state.inBlockquote=!0,this.lexer.state.lastToken=s[y-1];let B=this.blockquote(C);this.lexer.state.inBlockquote=x,this.lexer.state.lastToken=b,s.splice(y,s.length-y,B);let P=C.substring(B.raw.length).replace(/^\n/,""),L=P?P.split(`
`).length:0,N=L?t.slice(0,-L):t;if(N.length>0&&(r=`${r}
${N.join(`
`)}`),n=n.substring(0,n.length-S.length-D.text.length)+B.text,t=t.slice(N.length),t.length>0&&this.rules.other.blockquoteStart.test(t[0]))continue;break}else if((k==null?void 0:k.type)==="list"){let D=k,M=D.raw+S+`
`+t.join(`
`);this.lexer.state.inBlockquote=!0,this.lexer.state.lastToken=s[y-1];let C=this.list(M);this.lexer.state.top=f,this.lexer.state.inBlockquote=x,this.lexer.state.lastToken=b,s.splice(y,s.length-y,C);let B=D.raw.length+S.length,P=C.raw.length>B?M.slice(B+1,C.raw.length).split(`
`).length:0;if(P>0){let L=t.slice(0,P).join(`
`);r=`${r}
${L}`,n=`${n}
${L}`}if(t=t.slice(P),t.length>0&&!this.rules.other.blockquoteStart.test(t[0]))break;continue}}return{type:"blockquote",raw:r,tokens:s,text:n}}}list(a){var t;let e=this.rules.block.list.exec(a);if(e){if(!this.options.pedantic&&((t=this.lexer.state.lastToken)==null?void 0:t.type)==="text"&&!this.rules.other.listInterruptsParagraph.test(a))return;let r=a,n=()=>r.length-a.length,s=e[1].trim(),o=s.length>1,h={type:"list",raw:"",ordered:o,start:o?+s.slice(0,-1):"",loose:!1,items:[]};s=o?`\\d{1,9}\\${s.slice(-1)}`:`\\${s}`,this.options.pedantic&&(s=o?s:"[*+-]");let c=this.rules.other.listItemRegex(s),m=!1;for(;a;){let b=!1,y="";if(!(e=c.exec(a))||this.rules.block.hr.test(a))break;let k=n();a=a.substring(e[0].length);let S=e[2].split(`
`,1)[0],D=e[1].length,M=this.options.pedantic?qt(S,D):S.replace(this.rules.other.leadingSpaceTab,N=>qt(N,D)),C=a.split(`
`,1)[0],B=!M.trim(),P=0;if(this.options.pedantic?(P=2,y=M.trimStart()):B?P=D+1:(P=M.search(this.rules.other.nonSpaceChar),P=P>4?1:P,y=M.slice(P),M=y,P+=D),B&&this.rules.other.blankLine.test(C)&&(a=a.substring(C.length+1),b=!0),!b){let N=this.rules.other.nextBulletRegex(P),H=this.rules.other.hrRegex(P),W=this.rules.other.fencesBeginRegex(P),Z=this.options.pedantic?this.rules.other.pedanticHeadingBeginRegex(P):this.rules.other.headingBeginRegex(P),he=this.rules.other.htmlBeginRegex(P),se=this.rules.other.blockquoteBeginRegex(P),ye=!1,ce=this.options.pedantic?-2:-1,xe=0,Se=0;for(;a;){let Ue=a.split(`
`,1)[0],me;if(C=Ue,this.options.pedantic?(C=C.replace(this.rules.other.listReplaceNesting,"  "),me=C):me=C.replace(this.rules.other.leadingSpaceTab,Ae=>qt(Ae)),W.test(C)||Z.test(C)||he.test(C)||se.test(C)||N.test(C)||H.test(C))break;if(me.search(this.rules.other.nonSpaceChar)>=P||!C.trim())y+=`
`+me.slice(P),ye=!1;else{if(B)break;if(ce>-2&&Se<=y.length){for(let Q of y.slice(Se).split(`
`)){let Be=Q.search(this.rules.other.nonSpaceChar);if(ce>=0&&Be>=0&&(Be>=ce+4||!this.rules.other.listTextInterrupt.test(Q.slice(Be))))continue;ce=-1;let De=Q.includes("	")?Q:pn(Q,H,this.rules),dt=De.search(this.rules.other.nonSpaceChar);if(dt<0||dt>3)continue;let Fe=De.slice(dt);if(!this.rules.other.listTextInterrupt.test(Fe))ce=Q.length-Fe.length,xe=De===Q?ce+4:0;else if("`~<".includes(Fe[0])){ce=-2;break}}Se=y.length+1}let Ae=M;if(!this.options.pedantic&&!y.includes(`
`)&&!M.includes("	")&&(Ae=pn(M,H,this.rules),!Ae.trim()))break;let Ee=Ae.replace(this.rules.other.tabCharGlobal,"    ").search(this.rules.other.nonSpaceChar)>=4;if(Ee&&ce<0||W.test(Ae)||Z.test(Ae)||he.test(Ae)||H.test(Ae))break;if(!this.options.pedantic&&!ye){let Q=M.replace(this.rules.other.nestedContainerMarkers,"");if(this.rules.block.fences.test(Q)||this.rules.block.heading.test(Q)||this.rules.block.hr.test(Q))break}let Ie=!this.options.pedantic&&this.rules.other.listSetextUnderline.test(C)&&(Ee||!C.includes("	")&&this.rules.block.lheading.test(`${M}
${C}`))?" ".repeat(Ee?xe:4)+C.trimStart():C,Pe=!this.options.pedantic&&!ye&&me.startsWith("    ")?this.rules.block.list.exec(M):null;if(Pe!=null&&Pe[2]){let Q=Pe[1].length,Be=Pe[2].replace(this.rules.other.leadingSpaceTab,dt=>qt(dt,Q)),De=Be.search(this.rules.other.nonSpaceChar);De>0&&De<=4&&!this.rules.other.nestedBlockMarker.test(Be.slice(De))&&me.search(this.rules.other.nonSpaceChar)>=Q+De&&this.rules.other.listInterruptsParagraph.test(me.slice(Q+De))&&(Ie=`    ${me}`)}y+=`
`+Ie,Se=y.length+1,ye=!0}B=!C.trim(),a=a.substring(Ue.length+1),M=me.slice(P)}}let L=r.slice(k,n());h.loose||(m?h.loose=!0:this.rules.other.doubleBlankLine.test(L)&&(m=!0)),h.items.push({type:"list_item",raw:L,task:!!this.options.gfm&&this.rules.other.listIsTask.test(y),loose:!1,text:y,tokens:[]})}let p=h.items.at(-1);if(p)p.raw=p.raw.trimEnd(),p.text=p.text.trimEnd();else return;h.raw=r.slice(0,n()).trimEnd();let f=[],x=this.lexer.state.top;for(let b of h.items)if(this.lexer.state.top=!1,f.push(this.lexer.inlineQueue.length),b.tokens=this.lexer.blockTokens(b.text,[]),!h.loose){let y=b.tokens.filter(S=>S.type==="space"),k=y.length>0&&y.some(S=>this.rules.other.anyLine.test(S.raw));h.loose=k}this.lexer.state.top=x;for(let b=0;b<h.items.length;b++){let y=h.items[b],k=y.tokens[0];if(y.task&&((k==null?void 0:k.type)==="text"||(k==null?void 0:k.type)==="paragraph")){y.text=y.text.replace(this.rules.other.listReplaceTask,""),k.raw=k.raw.replace(this.rules.other.listReplaceTask,""),k.text=k.text.replace(this.rules.other.listReplaceTask,"");let S=this.lexer.inlineQueue;for(let M=f[b];M<S.length;M++)if(S[M].tokens===k.tokens){S[M].src=S[M].src.replace(this.rules.other.listReplaceTask,"");break}let D=this.rules.other.listTaskCheckbox.exec(y.raw);if(D){let M={type:"checkbox",raw:D[0]+" ",checked:D[0]!=="[ ]"};y.checked=M.checked,h.loose?y.tokens[0]&&["paragraph","text"].includes(y.tokens[0].type)&&"tokens"in y.tokens[0]&&y.tokens[0].tokens?(y.tokens[0].raw=M.raw+y.tokens[0].raw,y.tokens[0].text=M.raw+y.tokens[0].text,y.tokens[0].tokens.unshift(M)):y.tokens.unshift({type:"paragraph",raw:M.raw,text:M.raw,tokens:[M]}):y.tokens.unshift(M)}}else y.task&&(y.task=!1)}if(h.loose)for(let b of h.items){b.loose=!0;for(let y of b.tokens)y.type==="text"&&(y.type="paragraph")}return h}}html(a){var t;let e=this.rules.block.html.exec(a);if(e){let r=(t=this.lexer.state.lastToken)==null?void 0:t.type;if(!this.options.pedantic&&(r==="paragraph"||r==="text")&&!this.rules.other.htmlBeginRegex(4).test(a))return;let n=cn(e[0]);return{type:"html",block:!0,raw:n,pre:e[1]==="pre"||e[1]==="script"||e[1]==="style",text:n}}}def(a){let e=this.rules.block.def.exec(a);if(e){if(!this.rules.other.startAngleBracket.test(e[2])&&dn(e[2],"()")!==-1)return;let t=ma(e[1],this.options.pedantic),r=e[2]?e[2].replace(this.rules.other.hrefBrackets,"$1").replace(this.rules.inline.anyPunctuation,"$1"):"",n=e[3]?e[3].substring(1,e[3].length-1).replace(this.rules.inline.anyPunctuation,"$1"):e[3];return{type:"def",tag:t,raw:Xe(e[0],`
`),href:r,title:n}}}table(a){let e,t;if(this.options.gfm&&!this.options.pedantic){let o=this.rules.other.tableHeader.exec(a);if(!o||!this.rules.other.tableDelimiter.test(o[2])||(e=Ca(o[1]),t=o[2].replace(this.rules.other.tableAlignChars,"").split("|"),e.length!==t.length))return}let r=this.rules.block.table.exec(a);if(!r||!this.rules.other.tableDelimiter.test(r[2]))return;e??(e=Ca(r[1])),t??(t=r[2].replace(this.rules.other.tableAlignChars,"").split("|"));let n=this.rules.other.tableContent.test(r[3]??"")?r[3].replace(this.rules.other.tableRowBlankLine,"").split(`
`):[],s={type:"table",raw:Xe(r[0],`
`),header:[],align:[],rows:[]};if(e.length===t.length){for(let o of t)this.rules.other.tableAlignRight.test(o)?s.align.push("right"):this.rules.other.tableAlignCenter.test(o)?s.align.push("center"):this.rules.other.tableAlignLeft.test(o)?s.align.push("left"):s.align.push(null);for(let o=0;o<e.length;o++)s.header.push({text:e[o],tokens:this.lexer.inline(e[o]),header:!0,align:s.align[o]});for(let o of n)s.rows.push(Ca(o,s.header.length).map((h,c)=>({text:h,tokens:this.lexer.inline(h),header:!1,align:s.align[c]})));return s}}lheading(a){var t,r;let e=(!this.options.pedantic&&((r=(t=this.lexer)==null?void 0:t.state.lastToken)==null?void 0:r.type)==="def"?this.rules.block.lheadingAfterDef:this.rules.block.lheading).exec(a);if(e){let n=e[1].trim();return{type:"heading",raw:Xe(e[0],`
`),depth:e[2].charAt(0)==="="?1:2,text:n,tokens:this.lexer.inline(n)}}}paragraph(a){let e=this.rules.block.paragraph.exec(a);if(e){let t=e[1].charAt(e[1].length-1)===`
`?e[1].slice(0,-1):e[1];return{type:"paragraph",raw:e[0],text:t,tokens:this.lexer.inline(t)}}}text(a){let e=this.rules.block.text.exec(a);if(e){let t=e[0],r=e[0],n=this.rules.other.textIndentedContinuation.exec(a.slice(t.length));return n&&(t+=n[0],r+=n[0].replace(this.rules.other.codeRemoveIndent,"")),{type:"text",raw:t,text:r,tokens:this.lexer.inline(r)}}}escape(a){if(a.charCodeAt(0)!==92)return;let e=this.rules.inline.escape.exec(a);if(e)return{type:"escape",raw:e[0],text:e[1]}}tag(a){if(a.charCodeAt(0)!==60)return;let e=this.rules.inline.tag.exec(a);if(e)return!this.lexer.state.inLink&&this.rules.other.startATag.test(e[0])?this.lexer.state.inLink=!0:this.lexer.state.inLink&&this.rules.other.endATag.test(e[0])&&(this.lexer.state.inLink=!1),!this.lexer.state.inRawBlock&&this.rules.other.startPreScriptTag.test(e[0])?this.lexer.state.inRawBlock=!0:this.lexer.state.inRawBlock&&this.rules.other.endPreScriptTag.test(e[0])&&(this.lexer.state.inRawBlock=!1),{type:"html",raw:e[0],inLink:this.lexer.state.inLink,inRawBlock:this.lexer.state.inRawBlock,block:!1,text:e[0]}}link(a){if(this.lexer.state.linkParenPossible===!1)return;let e=a.charCodeAt(0);if(e!==91&&e!==33)return;let t=this.rules.inline.link.exec(a);if(t){let r=t[0].charAt(0)==="!"?2:1;if(!this.options.pedantic&&fn(a,t[1],r,this.rules))return;let n=t[2].trim();if(!this.options.pedantic&&this.rules.other.startAngleBracket.test(n)){if(!this.rules.other.endAngleBracket.test(n))return;let c=Xe(n.slice(0,-1),"\\");if((n.length-c.length)%2===0)return}else{let c=dn(t[2],"()");if(c===-2)return;if(c>-1){let m=(t[0].indexOf("!")===0?5:4)+t[1].length+c;t[2]=t[2].substring(0,c),t[0]=t[0].substring(0,m).trim(),t[3]=""}}let s=Xe(t[0].slice(0,-1),"\\");if((t[0].length-s.length)%2===0)return;let o=t[2],h="";if(this.options.pedantic){let c=this.rules.other.pedanticHrefTitle.exec(o);c&&(o=c[1],h=c[3])}else h=t[3]?t[3].slice(1,-1):"";return this.options.pedantic&&(o=o.trim()),this.rules.other.startAngleBracket.test(o)&&(this.options.pedantic&&!this.rules.other.endAngleBracket.test(n)?o=o.slice(1):o=o.slice(1,-1)),mn(t,{href:o&&o.replace(this.rules.inline.anyPunctuation,"$1"),title:h&&h.replace(this.rules.inline.anyPunctuation,"$1")},t[0],this.lexer,this.rules)}}reflink(a,e){let t=a.charCodeAt(0);if(t!==91&&t!==33)return;let r;if((r=this.rules.inline.reflink.exec(a))||(r=this.rules.inline.nolink.exec(a))){let n=r[0].charAt(0)==="!"?2:1;if(!this.options.pedantic&&fn(a,r[1],n,this.rules))return;let s=e[ma(r[2]||r[1],this.options.pedantic)];if(!s){let o=r[0].charAt(0);return{type:"text",raw:o,text:o}}return mn(r,s,r[0],this.lexer,this.rules)}}emStrong(a,e,t=""){let r=this.rules.inline.emStrongLDelim.exec(a);if(!r||!r[1]&&!r[2]&&!r[3]&&!r[4])return;let n=r[0][0],s=t===n,o=e.length-a.length,h=o;for(;!this.options.pedantic&&h>0&&e[h-1]===n;)h--;let c=[...e.slice(Math.max(0,h-2),h)].at(-1)??"",m=c==="*"||c==="_"||!!this.rules.inline.punctuation.exec(c);h<o&&(t=c);let p=h<o?m:t==="*"||t==="_"||!!this.rules.inline.punctuation.exec(t);if(r[4]&&t.match(this.rules.other.unicodeAlphaNumeric))return;let f=r[1]||r[3]||"";if(!f||!t||p){let x=[...r[0]].length-1,b,y,k=x,S=0,D=o-h+x,M=!this.options.pedantic&&!!c.trim()&&(!!f||n==="*"&&!m);if(n!=="*"&&n!=="_")return;let C=n==="*"?this.rules.inline.emStrongRDelimAst:this.rules.inline.emStrongRDelimUnd,B=fs(this,e,n),P=e.length-a.length+x;if(B<P)return;e=e.slice(-1*a.length+x);let L=B-P;for(C.lastIndex=0;(r=C.exec(e))!==null&&!(r.index>L);){if(b=r[1]||r[2]||r[3]||r[4]||r[5]||r[6],!b)continue;y=[...b].length;let N=y>k-x;if(r[3]||r[4]){k+=y;continue}else if((r[5]||r[6]||M&&N)&&D%3&&!((D+y)%3)){if(s&&(r[5]||r[6]))break;S+=y;continue}if(k-=y,k>0)continue;y=Math.min(y,y+k+S);let H=[...r[0]][0].length,W=a.slice(0,x+r.index+H+y);if(Math.min(x,y)%2){let he=W.slice(1,-1);return{type:"em",raw:W,text:he,tokens:this.lexer.inlineTokens(he)}}let Z=W.slice(2,-2);return{type:"strong",raw:W,text:Z,tokens:this.lexer.inlineTokens(Z)}}}}codespan(a){if(a.charCodeAt(0)!==96)return;let e=this.rules.inline.code.exec(a);if(e){let t=e[2].replace(this.rules.other.newLineCharGlobal," "),r=this.rules.other.nonSpaceChar.test(t),n=this.rules.other.startingSpaceChar.test(t)&&this.rules.other.endingSpaceChar.test(t);return r&&n&&(t=t.substring(1,t.length-1)),{type:"codespan",raw:e[0],text:t}}}br(a){let e=a.charCodeAt(0);if(e!==32&&e!==92&&e!==10)return;let t=this.rules.inline.br.exec(a);if(t)return{type:"br",raw:t[0]}}del(a,e,t=""){if(a.charCodeAt(0)!==126)return;let r=this.rules.inline.delLDelim.exec(a);if(r&&(!r[1]||!t||this.rules.inline.punctuation.exec(t))){let n=[...r[0]].length-1,s,o,h=n,c=this.rules.inline.delRDelim,m=gs(this,e),p=e.length-a.length+n;if(m<p)return;e=e.slice(-1*a.length+n);let f=m-p;for(c.lastIndex=0;(r=c.exec(e))!==null&&!(r.index>f);){if(s=r[1]||r[2]||r[3]||r[4]||r[5]||r[6],!s||(o=[...s].length,o!==n))continue;if(r[3]||r[4]){h+=o;continue}if(h-=o,h>0)continue;o=Math.min(o,o+h);let x=[...r[0]][0].length,b=a.slice(0,n+r.index+x+o),y=b.slice(n,-n);return{type:"del",raw:b,text:y,tokens:this.lexer.inlineTokens(y)}}}}autolink(a){if(a.charCodeAt(0)!==60)return;let e=this.rules.inline.autolink.exec(a);if(e){let t,r;return e[2]==="@"?(t=e[1],r="mailto:"+t):(t=e[1],r=t),{type:"link",raw:e[0],text:t,href:r,autolink:!0,tokens:[{type:"text",raw:t,text:t}]}}}url(a){var t;let e;if(e=this.rules.inline.url.exec(a)){let r,n;if(e[2]==="@")r=e[0],n="mailto:"+r;else{let s;do s=e[0],e[0]=((t=this.rules.inline._backpedal.exec(e[0]))==null?void 0:t[0])??"";while(s!==e[0]);r=e[0],e[1]==="www."?n="http://"+e[0]:n=e[0]}return{type:"link",raw:e[0],text:r,href:n,autolink:!0,tokens:[{type:"text",raw:r,text:r}]}}}inlineText(a){let e=this.rules.inline.text.exec(a);if(e){let t=this.lexer.state.inRawBlock;return{type:"text",raw:e[0],text:t?e[0]:zl(e[0]),escaped:t}}}},Le,vs,Ka,bs,ws,wt,qe=(wt=class{constructor(e){tn(this,Le);K(this,"tokens");K(this,"options");K(this,"state");K(this,"inlineQueue");K(this,"tokenizer");this.tokens=[],this.tokens.links=Object.create(null),this.options=e||xt,this.options.tokenizer=this.options.tokenizer||new bt,this.tokenizer=this.options.tokenizer,this.tokenizer.options=this.options,this.tokenizer.lexer=this,this.inlineQueue=[],this.state={inLink:!1,inRawBlock:!1,linkEmitted:!1,linkParenPossible:!0,top:!0,inBlockquote:!1};let t={other:U,block:ta.normal,inline:Bt.normal};this.options.pedantic?(t.block=ta.pedantic,t.inline=Bt.pedantic):this.options.gfm&&(t.block=ta.gfm,this.options.breaks?t.inline=Bt.breaks:t.inline=Bt.gfm),this.tokenizer.rules=t}static get rules(){return{block:ta,inline:Bt}}static lex(e,t){return new wt(t).lex(e)}static lexInline(e,t){let r=new wt(t);return e.includes("\r")&&(e=e.replace(U.carriageReturn,`
`)),r.inlineTokens(e)}lex(e){e=e.replace(U.carriageReturn,`
`),this.blockTokens(e,this.tokens);for(let t=0;t<this.inlineQueue.length;t++){let r=this.inlineQueue[t];this.state.inRawBlock=!1,this.inlineTokens(r.src,r.tokens)}return this.inlineQueue=[],this.tokens}blockTokens(e,t=[],r=!1){var c,m,p;this.tokenizer.lexer=this;let n=this.state.lastToken;this.options.pedantic&&(e=e.replace(U.tabCharGlobal,"    ").replace(U.spaceLine,""));let s=1/0,o,h=this.options.gfm&&!this.options.pedantic&&this.tokenizer.paragraph===bt.prototype.paragraph;for(;e;){if(e.length<s)s=e.length;else{this.infiniteLoopError(e.charCodeAt(0));break}this.state.lastToken=t.at(-1);let f;if((m=(c=this.options.extensions)==null?void 0:c.block)!=null&&m.some(b=>(f=b.call({lexer:this},e,t))?(e=e.substring(f.raw.length),t.push(f),!0):!1))continue;if(f=this.tokenizer.space(e)){e=e.substring(f.raw.length);let b=t.at(-1);f.raw.length===1&&b!==void 0?b.raw+=`
`:t.push(f);continue}if(f=this.tokenizer.code(e)){e=e.substring(f.raw.length);let b=t.at(-1);(b==null?void 0:b.type)==="paragraph"||(b==null?void 0:b.type)==="text"?(b.raw+=(b.raw.endsWith(`
`)?"":`
`)+f.raw,b.text+=`
`+f.text,this.inlineQueue.at(-1).src=b.text):t.push(f);continue}if(f=this.tokenizer.fences(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.heading(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.hr(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.blockquote(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.list(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.html(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.def(e)){e=e.substring(f.raw.length);let b=t.at(-1);(b==null?void 0:b.type)==="paragraph"||(b==null?void 0:b.type)==="text"?(b.raw+=(b.raw.endsWith(`
`)?"":`
`)+f.raw,b.text+=`
`+f.raw,this.inlineQueue.at(-1).src=b.text):(this.tokens.links[f.tag]||(this.tokens.links[f.tag]={href:f.href,title:f.title}),t.push(f));continue}if(f=this.tokenizer.table(e)){e=e.substring(f.raw.length),t.push(f);continue}if(f=this.tokenizer.lheading(e)){e=e.substring(f.raw.length),t.push(f);continue}let x=e;if((p=this.options.extensions)!=null&&p.startBlock){let b=1/0,y=e.slice(1),k;this.options.extensions.startBlock.forEach(S=>{k=S.call({lexer:this},y),typeof k=="number"&&k>=0&&(b=Math.min(b,k))}),b<1/0&&b>=0&&(x=e.substring(0,b+1))}if(this.state.top&&(f=this.tokenizer.paragraph(x))){let b=t.at(-1);(r||b===o&&h)&&(b==null?void 0:b.type)==="paragraph"?(b.raw+=(b.raw.endsWith(`
`)?"":`
`)+f.raw,b.text+=`
`+f.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=b.text,o=b):(t.push(f),o=f),r=x.length!==e.length,e=e.substring(f.raw.length);continue}if(f=this.tokenizer.text(e)){e=e.substring(f.raw.length);let b=t.at(-1);(b==null?void 0:b.type)==="text"?(b.raw+=(b.raw.endsWith(`
`)?"":`
`)+f.raw,b.text+=`
`+f.text,this.inlineQueue.pop(),this.inlineQueue.at(-1).src=b.text):t.push(f);continue}if(e){this.infiniteLoopError(e.charCodeAt(0));break}}return this.state.top=!0,this.state.lastToken=n,t}inline(e,t=[]){return this.inlineQueue.push({src:e,tokens:t}),t}linkInText(e){if(!e.includes("["))return!1;let t=this.tokenizer.rules.inline.link;for(let r of e.matchAll(this.tokenizer.rules.inline.blockSkip))if(t.test(r[0])&&e.charAt(r.index-1)!=="!")return!0;for(let r of e.matchAll(this.tokenizer.rules.inline.reflinkSearch)){let n=r[0],s=n.lastIndexOf("[");if(!(n.charAt(0)==="!"||!Object.hasOwn(this.tokens.links,ma(n.slice(s+1,-1),this.options.pedantic)))&&!(s>1&&this.linkInText(n.slice(1,s-1))))return!0}return!1}inlineTokens(e,t=[]){this.tokenizer.lexer=this;let r=this.state.linkParenPossible;this.state.linkParenPossible=e.includes(")");try{return At(this,Le,vs).call(this,e,t)}finally{this.state.linkParenPossible=r}}infiniteLoopError(e){let t="Infinite loop on byte: "+e;if(this.options.silent)console.error(t);else throw new Error(t)}},Le=new WeakSet,vs=function(e,t){var s;let r=e.includes("*")||e.includes("_")||e.includes("~"),n=r||(s=this.options.hooks)!=null&&s.emStrongMask||this.tokenizer.emStrong!==bt.prototype.emStrong||this.tokenizer.del!==bt.prototype.del?At(this,Le,ws).call(this,e):e;if(!r)return At(this,Le,Ka).call(this,e,n,t);El(this.tokenizer,n);try{return At(this,Le,Ka).call(this,e,n,t)}finally{Dl(this.tokenizer)}},Ka=function(e,t,r){var h,c,m;let n=!1,s="",o=1/0;for(;e;){if(e.length<o)o=e.length;else{this.infiniteLoopError(e.charCodeAt(0));break}n||(s=""),n=!1;let p;if((c=(h=this.options.extensions)==null?void 0:h.inline)!=null&&c.some(b=>(p=b.call({lexer:this},e,r))?(e=e.substring(p.raw.length),r.push(p),!0):!1))continue;if(p=this.tokenizer.escape(e)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.tag(e)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.link(e)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.reflink(e,this.tokens.links)){e=e.substring(p.raw.length);let b=r.at(-1);p.type==="text"&&(b==null?void 0:b.type)==="text"?(b.raw+=p.raw,b.text+=p.text):r.push(p);continue}let f=e[0];if(f==="*"||f==="_"){let b=t.length-e.length;if(fs(this.tokenizer,t,f)<=b){let y=1;for(;y<e.length&&e.charCodeAt(y)===f.charCodeAt(0);)y++;let k=e.substring(0,y),S=r.at(-1);(S==null?void 0:S.type)==="text"&&!!S.escaped===this.state.inRawBlock?(S.raw+=k,S.text+=k):r.push({type:"text",raw:k,text:k,escaped:this.state.inRawBlock}),e=e.substring(y),s=f,n=!0;continue}}else if(f==="~"){let b=t.length-e.length;if(gs(this.tokenizer,t)<=b){let y=1;for(;y<e.length&&e.charCodeAt(y)===126;)y++;let k=e.substring(0,y),S=r.at(-1);(S==null?void 0:S.type)==="text"&&!!S.escaped===this.state.inRawBlock?(S.raw+=k,S.text+=k):r.push({type:"text",raw:k,text:k,escaped:this.state.inRawBlock}),e=e.substring(y),s=f,n=!0;continue}}if(p=this.tokenizer.emStrong(e,t,s)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.codespan(e)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.br(e)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.del(e,t,s)){e=e.substring(p.raw.length),r.push(p);continue}if(p=this.tokenizer.autolink(e)){e=e.substring(p.raw.length),r.push(p);continue}if(!this.state.inLink&&(p=this.tokenizer.url(e))){e=e.substring(p.raw.length),r.push(p);continue}let x=e;if((m=this.options.extensions)!=null&&m.startInline){let b=1/0,y=e.slice(1),k;this.options.extensions.startInline.forEach(S=>{k=S.call({lexer:this},y),typeof k=="number"&&k>=0&&(b=Math.min(b,k))}),b<1/0&&b>=0&&(x=e.substring(0,b+1))}if(p=this.tokenizer.inlineText(x)){e=e.substring(p.raw.length),p.raw.slice(-1)!=="_"&&(s=p.raw.slice(-1)),n=!0;let b=r.at(-1);(b==null?void 0:b.type)==="text"?(b.raw+=p.raw,b.text+=p.text):r.push(p);continue}if(e){this.infiniteLoopError(e.charCodeAt(0));break}}return r},bs=function(e,t){let{blockSkip:r,tag:n,autolink:s}=this.tokenizer.rules.inline,o="",h=0,c;for(r.lastIndex=0;c=r.exec(e);){let m=c.index+(c[2]?c[2].length:0),p=c.index+c[0].length;if(e.charAt(m)==="<"){let f=t.slice(m),x=n.exec(f)||s.exec(f);if(!x){r.lastIndex=m+1;continue}p=m+x[0].length,r.lastIndex=p}o+=e.slice(h,m)+"["+"a".repeat(p-m-2)+"]",h=p}return o+e.slice(h)},ws=function(e){var r,n;let t=e;if(this.tokens.links&&e.includes("[")){let s=this.tokenizer.rules.inline.reflinkSearch,o=h=>{let c=h.lastIndexOf("[");if(!Object.hasOwn(this.tokens.links,ma(h.slice(c+1,-1),this.options.pedantic)))return h;if(c>1&&h.charAt(0)!=="!"){let m=h.slice(1,c-1);if(this.linkInText(m))return"["+m.replace(s,o)+"]["+"a".repeat(h.length-c-2)+"]"}return"["+"a".repeat(h.length-2)+"]"};t=t.replace(s,o)}return t=t.replace(this.tokenizer.rules.inline.anyPunctuationOutsideCode,(s,o,h)=>h?"+".repeat(s.length):o?o+s.slice(o.length,-o.length).replace(/`/g,"+")+o:s),t=At(this,Le,bs).call(this,t,e),t=((n=(r=this.options.hooks)==null?void 0:r.emStrongMask)==null?void 0:n.call({lexer:this},t))??t,t},wt);function Ya(a,e=!1){let t;for(let r=0;r<a.length;r++){let n=a[r],s=n;if(n.type==="codespan"||n.type==="escape"||e&&n.type==="text"){let o=ge(n.text,!0);o!==n.text&&(s={...n,text:o})}else if(n.type==="link"&&n.autolink){let o=ge(n.text,!0),h=n.tokens,c=h&&(h.length===1&&h[0].type==="text"&&h[0].text===n.text?o!==n.text?[{...h[0],text:o}]:h:Ya(h,!0));(o!==n.text||c!==h)&&(s=c!==h?{...n,text:o,tokens:c}:{...n,text:o})}else if("tokens"in n&&n.tokens){let o=Ya(n.tokens,e);o!==n.tokens&&(s={...n,tokens:o})}s!==n?(t||(t=a.slice(0,r)),t.push(s)):t&&t.push(n)}return t||a}var pa=class{constructor(e){K(this,"options");K(this,"parser");this.options=e||xt}space(e){return""}code({text:e,lang:t,escaped:r}){var o;let n=(o=(t||"").trim().match(U.notSpaceStart))==null?void 0:o[0],s=e?e.replace(U.endingNewline,"")+`
`:"";return n?'<pre><code class="language-'+ge(n)+'">'+(r?s:ge(s,!0))+`</code></pre>
`:"<pre><code>"+(r?s:ge(s,!0))+`</code></pre>
`}blockquote({tokens:e}){return`<blockquote>
${this.parser.parse(e)}</blockquote>
`}html({text:e}){return e}def(e){return""}heading({tokens:e,depth:t}){return`<h${t}>${this.parser.parseInline(e)}</h${t}>
`}hr(e){return`<hr>
`}list(e){let t=e.ordered,r=e.start,n="";for(let h=0;h<e.items.length;h++){let c=e.items[h];n+=this.listitem(c)}let s=t?"ol":"ul",o=t&&r!==1?' start="'+r+'"':"";return"<"+s+o+`>
`+n+"</"+s+`>
`}listitem(e){return`<li>${this.parser.parse(e.tokens)}</li>
`}checkbox({checked:e}){return"<input "+(e?'checked="" ':"")+'disabled="" type="checkbox"> '}paragraph({tokens:e}){return`<p>${this.parser.parseInline(e)}</p>
`}table(e){let t="",r="";for(let s=0;s<e.header.length;s++)r+=this.tablecell(e.header[s]);t+=this.tablerow({text:r});let n="";for(let s=0;s<e.rows.length;s++){let o=e.rows[s];r="";for(let h=0;h<o.length;h++)r+=this.tablecell(o[h]);n+=this.tablerow({text:r})}return n&&(n=`<tbody>${n}</tbody>`),`<table>
<thead>
`+t+`</thead>
`+n+`</table>
`}tablerow({text:e}){return`<tr>
${e}</tr>
`}tablecell(e){let t=this.parser.parseInline(e.tokens),r=e.header?"th":"td";return(e.align?`<${r} align="${e.align}">`:`<${r}>`)+t+`</${r}>
`}strong({tokens:e}){return`<strong>${this.parser.parseInline(e)}</strong>`}em({tokens:e}){return`<em>${this.parser.parseInline(e)}</em>`}codespan({text:e}){return`<code>${ge(e,!0)}</code>`}br(e){return"<br>"}del({tokens:e}){return`<del>${this.parser.parseInline(e)}</del>`}link({href:e,title:t,text:r,tokens:n,autolink:s}){let o=s?ge(r,!0):this.parser.parseInline(n),h=hn(e);if(h===null)return o;e=ge(h,s);let c='<a href="'+e+'"';return t&&(c+=' title="'+ge(t)+'"'),c+=">"+o+"</a>",c}image({href:e,title:t,text:r,tokens:n}){n&&(r=this.parser.parseInline(Ya(n),this.parser.textRenderer));let s=hn(e);if(s===null)return ge(r);e=s;let o=`<img src="${ge(e)}" alt="${ge(r)}"`;return t&&(o+=` title="${ge(t)}"`),o+=">",o}text(e){return"tokens"in e&&e.tokens?this.parser.parseInline(e.tokens):"escaped"in e&&e.escaped?e.text:ge(e.text)}},Er=class{constructor(){K(this,"parser")}strong({text:a,tokens:e}){return e?this.parser.parseInline(e,this):a}em({text:a,tokens:e}){return e?this.parser.parseInline(e,this):a}codespan({text:a}){return a}del({text:a,tokens:e}){return e?this.parser.parseInline(e,this):a}html({text:a}){return a}text({text:a}){return a}link({text:a,tokens:e}){return e?this.parser.parseInline(e,this):a}image({text:a,tokens:e}){return e?this.parser.parseInline(e,this):a}br(){return`
`}checkbox({raw:a}){return a}},Oe=class Qa{constructor(e){K(this,"options");K(this,"renderer");K(this,"textRenderer");this.options=e||xt,this.options.renderer=this.options.renderer||new pa,this.renderer=this.options.renderer,this.renderer.options=this.options,this.renderer.parser=this,this.textRenderer=new Er,this.textRenderer.parser=this}static parse(e,t){return new Qa(t).parse(e)}static parseInline(e,t){return new Qa(t).parseInline(e)}parse(e){var r;this.renderer.parser=this;let t="";for(let n=0;n<e.length;n++){let s=e[n],o=(r=this.options.extensions)==null?void 0:r.renderers;if(o&&Object.hasOwn(o,s.type)&&o[s.type]){let c=s,m=o[c.type].call({parser:this},c);if(m!==!1||!["space","hr","heading","code","table","blockquote","list","checkbox","html","def","paragraph","text"].includes(c.type)){t+=m===!1?"":m??"";continue}}let h=s;switch(h.type){case"space":{t+=this.renderer.space(h);break}case"hr":{t+=this.renderer.hr(h);break}case"heading":{t+=this.renderer.heading(h);break}case"code":{t+=this.renderer.code(h);break}case"table":{t+=this.renderer.table(h);break}case"blockquote":{t+=this.renderer.blockquote(h);break}case"list":{t+=this.renderer.list(h);break}case"checkbox":{t+=this.renderer.checkbox(h);break}case"html":{t+=this.renderer.html(h);break}case"def":{t+=this.renderer.def(h);break}case"paragraph":{t+=this.renderer.paragraph(h);break}case"text":{t+=this.renderer.text(h);break}default:{let c='Token with "'+h.type+'" type was not found.';if(this.options.silent)return console.error(c),"";throw new Error(c)}}}return t}parseInline(e,t=this.renderer){var n;t.parser=this;let r="";for(let s=0;s<e.length;s++){let o=e[s],h=(n=this.options.extensions)==null?void 0:n.renderers;if(h&&Object.hasOwn(h,o.type)&&h[o.type]){let m=h[o.type].call({parser:this},o);if(m!==!1||!["escape","html","link","image","checkbox","strong","em","codespan","br","del","text"].includes(o.type)){r+=m===!1?"":m??"";continue}}let c=o;switch(c.type){case"escape":{r+=t.text(c);break}case"html":{r+=t.html(c);break}case"link":{r+=t.link(c);break}case"image":{r+=t.image(c);break}case"checkbox":{r+=t.checkbox(c);break}case"strong":{r+=t.strong(c);break}case"em":{r+=t.em(c);break}case"codespan":{r+=t.codespan(c);break}case"br":{r+=t.br(c);break}case"del":{r+=t.del(c);break}case"text":{r+=t.text(c);break}default:{let m='Token with "'+c.type+'" type was not found.';if(this.options.silent)return console.error(m),"";throw new Error(m)}}}return r}},ha,ft=(ha=class{constructor(a){K(this,"options");K(this,"block");this.options=a||xt}preprocess(a){return a}postprocess(a){return a}processAllTokens(a){return a}emStrongMask(a){return a}provideLexer(a=this.block){return a?qe.lex:qe.lexInline}provideParser(a=this.block){return a?Oe.parse:Oe.parseInline}},K(ha,"passThroughHooks",new Set(["preprocess","postprocess","processAllTokens","emStrongMask"])),K(ha,"passThroughHooksRespectAsync",new Set(["preprocess","postprocess","processAllTokens"])),ha);function at(a,e){if(Array.isArray(e))for(let t=0;t<e.length;t++)a.push(e[t]);else a.push(e)}var ys=class{constructor(...a){K(this,"defaults",wr());K(this,"options",this.setOptions);K(this,"parse",this.parseMarkdown(!0));K(this,"parseInline",this.parseMarkdown(!1));K(this,"Parser",Oe);K(this,"Renderer",pa);K(this,"TextRenderer",Er);K(this,"Lexer",qe);K(this,"Tokenizer",bt);K(this,"Hooks",ft);this.use(...a)}walkTokens(a,e){var r,n;let t=[];for(let s of a)switch(at(t,e.call(this,s)),s.type){case"table":{let o=s;for(let h of o.header)at(t,this.walkTokens(h.tokens,e));for(let h of o.rows)for(let c of h)at(t,this.walkTokens(c.tokens,e));break}case"list":{let o=s;at(t,this.walkTokens(o.items,e));break}default:{let o=s;(n=(r=this.defaults.extensions)==null?void 0:r.childTokens)!=null&&n[o.type]?this.defaults.extensions.childTokens[o.type].forEach(h=>{if(o[h]){let c=o[h].flat(1/0);at(t,this.walkTokens(c,e))}}):o.tokens&&at(t,this.walkTokens(o.tokens,e))}}return t}use(...a){let e=this.defaults.extensions||{renderers:Object.create(null),childTokens:Object.create(null)};return a.forEach(t=>{let r={...t};if(r.async=this.defaults.async||r.async||!1,t.extensions&&(t.extensions.forEach(n=>{if(!n.name)throw new Error("extension name required");if("renderer"in n&&n.renderer){let s=n.renderer,o=e.renderers[n.name];o?e.renderers[n.name]=function(...h){let c=s.apply(this,h);return c===!1&&(c=o.apply(this,h)),c}:e.renderers[n.name]=s}if("tokenizer"in n&&n.tokenizer){if(!n.level||n.level!=="block"&&n.level!=="inline")throw new Error("extension level must be 'block' or 'inline'");let s=e[n.level];s?s.unshift(n.tokenizer):e[n.level]=[n.tokenizer],n.start&&(n.level==="block"?e.startBlock?e.startBlock.push(n.start):e.startBlock=[n.start]:n.level==="inline"&&(e.startInline?e.startInline.push(n.start):e.startInline=[n.start]))}"childTokens"in n&&n.childTokens&&(e.childTokens[n.name]=n.childTokens)}),r.extensions=e),t.renderer){let n=this.defaults.renderer||new pa(this.defaults);for(let s in t.renderer){if(!(s in n))throw new Error(`renderer '${s}' does not exist`);if(["options","parser"].includes(s))continue;let o=s,h=t.renderer[o];if(h===void 0)continue;let c=n[o];n[o]=(...m)=>{let p=h.apply(n,m);return p===!1&&(p=c.apply(n,m)),p===!1?"":p??""}}r.renderer=n}if(t.tokenizer){let n=this.defaults.tokenizer||new bt(this.defaults);for(let s in t.tokenizer){if(!(s in n))throw new Error(`tokenizer '${s}' does not exist`);if(["options","rules","lexer"].includes(s))continue;let o=s,h=t.tokenizer[o];if(h===void 0)continue;let c=n[o];n[o]=(...m)=>{let p=h.apply(n,m);return p===!1&&(p=c.apply(n,m)),p}}r.tokenizer=n}if(t.hooks){let n=this.defaults.hooks||new ft;for(let s in t.hooks){if(!(s in n))throw new Error(`hook '${s}' does not exist`);if(["options","block"].includes(s))continue;let o=s,h=t.hooks[o];if(h===void 0)continue;let c=n[o];if(ft.passThroughHooks.has(s)){let m=ft.passThroughHooksRespectAsync.has(s);n[o]=function(p){var b,y;let f=(this&&typeof this=="object"?"options"in this&&this.options?this:"lexer"in this?(y=(b=this.lexer)==null?void 0:b.options)==null?void 0:y.hooks:void 0:void 0)??n;if(m&&f.options.async)return(async()=>{let k=await h.call(f,p);return c.call(f,k)})();let x=h.call(f,p);return c.call(f,x)}}else n[o]=function(...m){let p=this&&typeof this=="object"&&this.options?this:n;if(p.options.async)return(async()=>{let x=await h.apply(p,m);return x===!1&&(x=await c.apply(p,m)),x})();let f=h.apply(p,m);return f===!1&&(f=c.apply(p,m)),f}}r.hooks=n}if(t.walkTokens){let n=this.defaults.walkTokens,s=t.walkTokens;r.walkTokens=function(o){let h=[];return at(h,s.call(this,o)),n&&at(h,n.call(this,o)),h}}this.defaults={...this.defaults,...r}}),this}setOptions(a){return this.defaults={...this.defaults,...a},this}lexer(a,e){return qe.lex(a,e??this.defaults)}parser(a,e){return Oe.parse(a,e??this.defaults)}parseMarkdown(a){return(e,t)=>{let r={...t},n={...this.defaults,...r},s=this.onError(!!n.silent,!!n.async);if(this.defaults.async===!0&&r.async===!1)return s(new Error("marked(): The async option was set to true by an extension. Remove async: false from the parse options object to return a Promise."));if(typeof e>"u"||e===null)return s(new Error("marked(): input parameter is undefined or null"));if(typeof e!="string")return s(new Error("marked(): input parameter is of type "+Object.prototype.toString.call(e)+", string expected"));if(n.hooks&&((n.async||n.hooks!==this.defaults.hooks)&&Object.getPrototypeOf(n.hooks)===ft.prototype&&(n.hooks=Object.assign(Object.create(ft.prototype),n.hooks)),n.hooks.options=n,n.hooks.block=a),n.async)return(async()=>{let o=n.hooks?await n.hooks.preprocess(e):e,h=await(n.hooks?await n.hooks.provideLexer(a):a?qe.lex:qe.lexInline)(o,n),c=n.hooks?await n.hooks.processAllTokens(h):h;n.walkTokens&&await Promise.all(this.walkTokens(c,n.walkTokens));let m=await(n.hooks?await n.hooks.provideParser(a):a?Oe.parse:Oe.parseInline)(c,n);return n.hooks?await n.hooks.postprocess(m):m})().catch(s);try{n.hooks&&(e=n.hooks.preprocess(e));let o=(n.hooks?n.hooks.provideLexer(a):a?qe.lex:qe.lexInline)(e,n);n.hooks&&(o=n.hooks.processAllTokens(o)),n.walkTokens&&this.walkTokens(o,n.walkTokens);let h=(n.hooks?n.hooks.provideParser(a):a?Oe.parse:Oe.parseInline)(o,n);return n.hooks&&(h=n.hooks.postprocess(h)),h}catch(o){return s(o)}}}onError(a,e){return t=>{let r=t instanceof Error?t:new Error(String(t)),n=r.message+`
Please report this to https://github.com/markedjs/marked.`;if(a){let s="<p>An error occurred:</p><pre>"+ge(n,!0)+"</pre>";return e?Promise.resolve(s):s}try{r.message=n}catch{}if(e)return Promise.reject(r);throw r}}},yt=new ys;function J(a,e){return yt.parse(a,e)}function Pl(a,e){return yt.parseInline(a,e)}J.options=J.setOptions=function(a){return yt.setOptions(a),J.defaults=yt.defaults,rs(J.defaults),J};J.getDefaults=wr;J.defaults=xt;function Bl(...a){return yt.use(...a),J.defaults=yt.defaults,rs(J.defaults),J}J.use=Bl;J.walkTokens=function(a,e){return yt.walkTokens(a,e)};J.parseInline=Pl;J.Parser=Oe;J.parser=Oe.parse;J.Renderer=pa;J.TextRenderer=Er;J.Lexer=qe;J.lexer=qe.lex;J.Tokenizer=bt;J.Hooks=ft;J.parse=J;J.options;J.setOptions;J.walkTokens;J.parseInline;Oe.parse;qe.lex;class _ extends Error{constructor(e,t){var r="KaTeX parse error: "+e,n,s,o=t&&t.loc;if(o&&o.start<=o.end){var h=o.lexer.input;n=o.start,s=o.end,n===h.length?r+=" at end of input: ":r+=" at position "+(n+1)+": ";var c=h.slice(n,s).replace(/[^]/g,"$&̲"),m;n>15?m="…"+h.slice(n-15,n):m=h.slice(0,n);var p;s+15<h.length?p=h.slice(s,s+15)+"…":p=h.slice(s),r+=m+c+p}super(r),this.name="ParseError",this.position=void 0,this.length=void 0,this.rawMessage=void 0,Object.setPrototypeOf(this,_.prototype),this.position=n,n!=null&&s!=null&&(this.length=s-n),this.rawMessage=e}}var ql=/([A-Z])/g,Ol=a=>a.replace(ql,"-$1").toLowerCase(),Ll={"&":"&amp;",">":"&gt;","<":"&lt;",'"':"&quot;","'":"&#x27;"},Fl=/[&><"']/g,pe=a=>String(a).replace(Fl,e=>Ll[e]),ca=a=>a.type==="ordgroup"||a.type==="color"?a.body.length===1?ca(a.body[0]):a:a.type==="font"?ca(a.body):a,jl=new Set(["mathord","textord","atom"]),Je=a=>jl.has(ca(a).type),Nl=a=>{var e=/^[\x00-\x20]*([^\\/#?]*?)(:|&#0*58|&#x0*3a|&colon)/i.exec(a);return e?e[2]!==":"||!/^[a-zA-Z][a-zA-Z0-9+\-.]*$/.test(e[1])?null:e[1].toLowerCase():"_relative"},Ja={displayMode:{type:"boolean",description:"Render math in display mode, which puts the math in display style (so \\int and \\sum are large, for example), and centers the math on the page on its own line.",cli:"-d, --display-mode"},output:{type:{enum:["htmlAndMathml","html","mathml"]},description:"Determines the markup language of the output.",cli:"-F, --format <type>"},leqno:{type:"boolean",description:"Render display math in leqno style (left-justified tags)."},fleqn:{type:"boolean",description:"Render display math flush left."},throwOnError:{type:"boolean",default:!0,cli:"-t, --no-throw-on-error",cliDescription:"Render errors (in the color given by --error-color) instead of throwing a ParseError exception when encountering an error."},errorColor:{type:"string",default:"#cc0000",cli:"-c, --error-color <color>",cliDescription:"A color string given in the format 'rgb' or 'rrggbb' (no #). This option determines the color of errors rendered by the -t option.",cliProcessor:a=>"#"+a},macros:{type:"object",cli:"-m, --macro <def>",cliDescription:"Define custom macro of the form '\\foo:expansion' (use multiple -m arguments for multiple macros).",cliDefault:[],cliProcessor:(a,e)=>(e.push(a),e)},minRuleThickness:{type:"number",description:"Specifies a minimum thickness, in ems, for fraction lines, `\\sqrt` top lines, `{array}` vertical lines, `\\hline`, `\\hdashline`, `\\underline`, `\\overline`, and the borders of `\\fbox`, `\\boxed`, and `\\fcolorbox`.",processor:a=>Math.max(0,a),cli:"--min-rule-thickness <size>",cliProcessor:parseFloat},colorIsTextColor:{type:"boolean",description:"Makes \\color behave like LaTeX's 2-argument \\textcolor, instead of LaTeX's one-argument \\color mode change.",cli:"-b, --color-is-text-color"},strict:{type:[{enum:["warn","ignore","error"]},"boolean","function"],description:"Turn on strict / LaTeX faithfulness mode, which throws an error if the input uses features that are not supported by LaTeX.",cli:"-S, --strict",cliDefault:!1},trust:{type:["boolean","function"],description:"Trust the input, enabling all HTML features such as \\url.",cli:"-T, --trust"},maxSize:{type:"number",default:1/0,description:"If non-zero, all user-specified sizes, e.g. in \\rule{500em}{500em}, will be capped to maxSize ems. Otherwise, elements and spaces can be arbitrarily large",processor:a=>Math.max(0,a),cli:"-s, --max-size <n>",cliProcessor:parseInt},maxExpand:{type:"number",default:1e3,description:"Limit the number of macro expansions to the specified number, to prevent e.g. infinite macro loops. If set to Infinity, the macro expander will try to fully expand as in LaTeX.",processor:a=>Math.max(0,a),cli:"-e, --max-expand <n>",cliProcessor:a=>a==="Infinity"?1/0:parseInt(a)},globalGroup:{type:"boolean",cli:!1}};function Gl(a){if(typeof a!="string")return a.enum[0];switch(a){case"boolean":return!1;case"string":return"";case"number":return 0;case"object":return{};default:throw new Error("Unexpected schema type; settings must declare an explicit default.")}}function Hl(a){if(Object.prototype.hasOwnProperty.call(a,"default")&&a.default!==void 0)return a.default;var e=Array.isArray(a.type)?a.type[0]:a.type;return Gl(e)}function Wl(a,e,t,r){var n=Object.prototype.hasOwnProperty.call(t,e)?t[e]:void 0,s=Object.prototype.hasOwnProperty.call(r,"processor")?r.processor:void 0;a[e]=n!==void 0?s?s(n):n:Hl(r)}class Dr{constructor(e){e===void 0&&(e={}),this.displayMode=void 0,this.output=void 0,this.leqno=void 0,this.fleqn=void 0,this.throwOnError=void 0,this.errorColor=void 0,this.macros=void 0,this.minRuleThickness=void 0,this.colorIsTextColor=void 0,this.strict=void 0,this.trust=void 0,this.maxSize=void 0,this.maxExpand=void 0,this.globalGroup=void 0,e=e||{};for(var t of Object.keys(Ja)){var r=Ja[t];r&&Wl(this,t,e,r)}}reportNonstrict(e,t,r){var n=this.strict;if(typeof n=="function"&&(n=n(e,t,r)),!(!n||n==="ignore")){if(n===!0||n==="error")throw new _("LaTeX-incompatible input and strict mode is set to 'error': "+(t+" ["+e+"]"),r);n==="warn"?typeof console<"u"&&console.warn("LaTeX-incompatible input and strict mode is set to 'warn': "+(t+" ["+e+"]")):typeof console<"u"&&console.warn("LaTeX-incompatible input and strict mode is set to "+("unrecognized '"+n+"': "+t+" ["+e+"]"))}}useStrictBehavior(e,t,r){var n=this.strict;if(typeof n=="function")try{n=n(e,t,r)}catch{n="error"}return!n||n==="ignore"?!1:n===!0||n==="error"?!0:n==="warn"?(typeof console<"u"&&console.warn("LaTeX-incompatible input and strict mode is set to 'warn': "+(t+" ["+e+"]")),!1):(typeof console<"u"&&console.warn("LaTeX-incompatible input and strict mode is set to "+("unrecognized '"+n+"': "+t+" ["+e+"]")),!1)}isTrusted(e){if("url"in e&&e.url&&!e.protocol){var t=Nl(e.url);if(t==null)return!1;e.protocol=t}var r=typeof this.trust=="function"?this.trust(e):this.trust;return!!r}}class rt{constructor(e,t,r){this.id=void 0,this.size=void 0,this.cramped=void 0,this.id=e,this.size=t,this.cramped=r}sup(){return je[Vl[this.id]]}sub(){return je[Ul[this.id]]}fracNum(){return je[Xl[this.id]]}fracDen(){return je[Zl[this.id]]}cramp(){return je[Kl[this.id]]}text(){return je[Yl[this.id]]}isTight(){return this.size>=2}}var Cr=0,fa=1,Mt=2,Ye=3,jt=4,Re=5,zt=6,be=7,je=[new rt(Cr,0,!1),new rt(fa,0,!0),new rt(Mt,1,!1),new rt(Ye,1,!0),new rt(jt,2,!1),new rt(Re,2,!0),new rt(zt,3,!1),new rt(be,3,!0)],Vl=[jt,Re,jt,Re,zt,be,zt,be],Ul=[Re,Re,Re,Re,be,be,be,be],Xl=[Mt,Ye,jt,Re,zt,be,zt,be],Zl=[Ye,Ye,Re,Re,be,be,be,be],Kl=[fa,fa,Ye,Ye,Re,Re,be,be],Yl=[Cr,fa,Mt,Ye,Mt,Ye,Mt,Ye],j={DISPLAY:je[Cr],TEXT:je[Mt],SCRIPT:je[jt],SCRIPTSCRIPT:je[zt]},er=[{name:"latin",blocks:[[256,591],[768,879]]},{name:"cyrillic",blocks:[[1024,1279]]},{name:"armenian",blocks:[[1328,1423]]},{name:"brahmic",blocks:[[2304,4255]]},{name:"georgian",blocks:[[4256,4351]]},{name:"cjk",blocks:[[12288,12543],[19968,40879],[65280,65376]]},{name:"hangul",blocks:[[44032,55215]]}];function Ql(a){for(var e=0;e<er.length;e++)for(var t=er[e],r=0;r<t.blocks.length;r++){var n=t.blocks[r];if(a>=n[0]&&a<=n[1])return t.name}return null}var da=[];er.forEach(a=>a.blocks.forEach(e=>da.push(...e)));function xs(a){for(var e=0;e<da.length;e+=2)if(a>=da[e]&&a<=da[e+1])return!0;return!1}var de=a=>a+" "+a,Tt=80,Jl=function(e,t){return"M95,"+(622+e+t)+`
c-2.7,0,-7.17,-2.7,-13.5,-8c-5.8,-5.3,-9.5,-10,-9.5,-14
c0,-2,0.3,-3.3,1,-4c1.3,-2.7,23.83,-20.7,67.5,-54
c44.2,-33.3,65.8,-50.3,66.5,-51c1.3,-1.3,3,-2,5,-2c4.7,0,8.7,3.3,12,10
s173,378,173,378c0.7,0,35.3,-71,104,-213c68.7,-142,137.5,-285,206.5,-429
c69,-144,104.5,-217.7,106.5,-221
l`+e/2.075+" -"+e+`
c5.3,-9.3,12,-14,20,-14
H400000v`+(40+e)+`H845.2724
s-225.272,467,-225.272,467s-235,486,-235,486c-2.7,4.7,-9,7,-19,7
c-6,0,-10,-1,-12,-3s-194,-422,-194,-422s-65,47,-65,47z
M`+(834+e)+" "+t+"h400000v"+(40+e)+"h-400000z"},eh=function(e,t){return"M263,"+(601+e+t)+`c0.7,0,18,39.7,52,119
c34,79.3,68.167,158.7,102.5,238c34.3,79.3,51.8,119.3,52.5,120
c340,-704.7,510.7,-1060.3,512,-1067
l`+e/2.084+" -"+e+`
c4.7,-7.3,11,-11,19,-11
H40000v`+(40+e)+`H1012.3
s-271.3,567,-271.3,567c-38.7,80.7,-84,175,-136,283c-52,108,-89.167,185.3,-111.5,232
c-22.3,46.7,-33.8,70.3,-34.5,71c-4.7,4.7,-12.3,7,-23,7s-12,-1,-12,-1
s-109,-253,-109,-253c-72.7,-168,-109.3,-252,-110,-252c-10.7,8,-22,16.7,-34,26
c-22,17.3,-33.3,26,-34,26s-26,-26,-26,-26s76,-59,76,-59s76,-60,76,-60z
M`+(1001+e)+" "+t+"h400000v"+(40+e)+"h-400000z"},th=function(e,t){return"M983 "+(10+e+t)+`
l`+e/3.13+" -"+e+`
c4,-6.7,10,-10,18,-10 H400000v`+(40+e)+`
H1013.1s-83.4,268,-264.1,840c-180.7,572,-277,876.3,-289,913c-4.7,4.7,-12.7,7,-24,7
s-12,0,-12,0c-1.3,-3.3,-3.7,-11.7,-7,-25c-35.3,-125.3,-106.7,-373.3,-214,-744
c-10,12,-21,25,-33,39s-32,39,-32,39c-6,-5.3,-15,-14,-27,-26s25,-30,25,-30
c26.7,-32.7,52,-63,76,-91s52,-60,52,-60s208,722,208,722
c56,-175.3,126.3,-397.3,211,-666c84.7,-268.7,153.8,-488.2,207.5,-658.5
c53.7,-170.3,84.5,-266.8,92.5,-289.5z
M`+(1001+e)+" "+t+"h400000v"+(40+e)+"h-400000z"},ah=function(e,t){return"M424,"+(2398+e+t)+`
c-1.3,-0.7,-38.5,-172,-111.5,-514c-73,-342,-109.8,-513.3,-110.5,-514
c0,-2,-10.7,14.3,-32,49c-4.7,7.3,-9.8,15.7,-15.5,25c-5.7,9.3,-9.8,16,-12.5,20
s-5,7,-5,7c-4,-3.3,-8.3,-7.7,-13,-13s-13,-13,-13,-13s76,-122,76,-122s77,-121,77,-121
s209,968,209,968c0,-2,84.7,-361.7,254,-1079c169.3,-717.3,254.7,-1077.7,256,-1081
l`+e/4.223+" -"+e+`c4,-6.7,10,-10,18,-10 H400000
v`+(40+e)+`H1014.6
s-87.3,378.7,-272.6,1166c-185.3,787.3,-279.3,1182.3,-282,1185
c-2,6,-10,9,-24,9
c-8,0,-12,-0.7,-12,-2z M`+(1001+e)+" "+t+`
h400000v`+(40+e)+"h-400000z"},rh=function(e,t){return"M473,"+(2713+e+t)+`
c339.3,-1799.3,509.3,-2700,510,-2702 l`+e/5.298+" -"+e+`
c3.3,-7.3,9.3,-11,18,-11 H400000v`+(40+e)+`H1017.7
s-90.5,478,-276.2,1466c-185.7,988,-279.5,1483,-281.5,1485c-2,6,-10,9,-24,9
c-8,0,-12,-0.7,-12,-2c0,-1.3,-5.3,-32,-16,-92c-50.7,-293.3,-119.7,-693.3,-207,-1200
c0,-1.3,-5.3,8.7,-16,30c-10.7,21.3,-21.3,42.7,-32,64s-16,33,-16,33s-26,-26,-26,-26
s76,-153,76,-153s77,-151,77,-151c0.7,0.7,35.7,202,105,604c67.3,400.7,102,602.7,104,
606zM`+(1001+e)+" "+t+"h400000v"+(40+e)+"H1017.7z"},nh=function(e){var t=e/2;return"M400000 "+e+" H0 L"+t+" 0 l65 45 L145 "+(e-80)+" H400000z"},sh=function(e,t,r){var n=r-54-t-e;return"M702 "+(e+t)+"H400000"+(40+e)+`
H742v`+n+`l-4 4-4 4c-.667.7 -2 1.5-4 2.5s-4.167 1.833-6.5 2.5-5.5 1-9.5 1
h-12l-28-84c-16.667-52-96.667 -294.333-240-727l-212 -643 -85 170
c-4-3.333-8.333-7.667-13 -13l-13-13l77-155 77-156c66 199.333 139 419.667
219 661 l218 661zM702 `+t+"H400000v"+(40+e)+"H742z"},ih=function(e,t,r){t=1e3*t;var n="";switch(e){case"sqrtMain":n=Jl(t,Tt);break;case"sqrtSize1":n=eh(t,Tt);break;case"sqrtSize2":n=th(t,Tt);break;case"sqrtSize3":n=ah(t,Tt);break;case"sqrtSize4":n=rh(t,Tt);break;case"sqrtTall":n=sh(t,Tt,r)}return n},oh=function(e,t){switch(e){case"⎜":return de("M291 0 H417 V"+t+" H291z");case"∣":return de("M145 0 H188 V"+t+" H145z");case"∥":return de("M145 0 H188 V"+t+" H145z")+de("M367 0 H410 V"+t+" H367z");case"⎟":return de("M457 0 H583 V"+t+" H457z");case"⎢":return de("M319 0 H403 V"+t+" H319z");case"⎥":return de("M263 0 H347 V"+t+" H263z");case"⎪":return de("M384 0 H504 V"+t+" H384z");case"⏐":return de("M312 0 H355 V"+t+" H312z");case"‖":return de("M257 0 H300 V"+t+" H257z")+de("M478 0 H521 V"+t+" H478z");default:return""}},gn={doubleleftarrow:`M262 157
l10-10c34-36 62.7-77 86-123 3.3-8 5-13.3 5-16 0-5.3-6.7-8-20-8-7.3
 0-12.2.5-14.5 1.5-2.3 1-4.8 4.5-7.5 10.5-49.3 97.3-121.7 169.3-217 216-28
 14-57.3 25-88 33-6.7 2-11 3.8-13 5.5-2 1.7-3 4.2-3 7.5s1 5.8 3 7.5
c2 1.7 6.3 3.5 13 5.5 68 17.3 128.2 47.8 180.5 91.5 52.3 43.7 93.8 96.2 124.5
 157.5 9.3 8 15.3 12.3 18 13h6c12-.7 18-4 18-10 0-2-1.7-7-5-15-23.3-46-52-87
-86-123l-10-10h399738v-40H218c328 0 0 0 0 0l-10-8c-26.7-20-65.7-43-117-69 2.7
-2 6-3.7 10-5 36.7-16 72.3-37.3 107-64l10-8h399782v-40z
m8 0v40h399730v-40zm0 194v40h399730v-40z`,doublerightarrow:`M399738 392l
-10 10c-34 36-62.7 77-86 123-3.3 8-5 13.3-5 16 0 5.3 6.7 8 20 8 7.3 0 12.2-.5
 14.5-1.5 2.3-1 4.8-4.5 7.5-10.5 49.3-97.3 121.7-169.3 217-216 28-14 57.3-25 88
-33 6.7-2 11-3.8 13-5.5 2-1.7 3-4.2 3-7.5s-1-5.8-3-7.5c-2-1.7-6.3-3.5-13-5.5-68
-17.3-128.2-47.8-180.5-91.5-52.3-43.7-93.8-96.2-124.5-157.5-9.3-8-15.3-12.3-18
-13h-6c-12 .7-18 4-18 10 0 2 1.7 7 5 15 23.3 46 52 87 86 123l10 10H0v40h399782
c-328 0 0 0 0 0l10 8c26.7 20 65.7 43 117 69-2.7 2-6 3.7-10 5-36.7 16-72.3 37.3
-107 64l-10 8H0v40zM0 157v40h399730v-40zm0 194v40h399730v-40z`,leftarrow:`M400000 241H110l3-3c68.7-52.7 113.7-120
 135-202 4-14.7 6-23 6-25 0-7.3-7-11-21-11-8 0-13.2.8-15.5 2.5-2.3 1.7-4.2 5.8
-5.5 12.5-1.3 4.7-2.7 10.3-4 17-12 48.7-34.8 92-68.5 130S65.3 228.3 18 247
c-10 4-16 7.7-18 11 0 8.7 6 14.3 18 17 47.3 18.7 87.8 47 121.5 85S196 441.3 208
 490c.7 2 1.3 5 2 9s1.2 6.7 1.5 8c.3 1.3 1 3.3 2 6s2.2 4.5 3.5 5.5c1.3 1 3.3
 1.8 6 2.5s6 1 10 1c14 0 21-3.7 21-11 0-2-2-10.3-6-25-20-79.3-65-146.7-135-202
 l-3-3h399890zM100 241v40h399900v-40z`,leftbrace:`M6 548l-6-6v-35l6-11c56-104 135.3-181.3 238-232 57.3-28.7 117
-45 179-50h399577v120H403c-43.3 7-81 15-113 26-100.7 33-179.7 91-237 174-2.7
 5-6 9-10 13-.7 1-7.3 1-20 1H6z`,leftbraceunder:`M0 6l6-6h17c12.688 0 19.313.3 20 1 4 4 7.313 8.3 10 13
 35.313 51.3 80.813 93.8 136.5 127.5 55.688 33.7 117.188 55.8 184.5 66.5.688
 0 2 .3 4 1 18.688 2.7 76 4.3 172 5h399450v120H429l-6-1c-124.688-8-235-61.7
-331-161C60.687 138.7 32.312 99.3 7 54L0 41V6z`,leftgroup:`M400000 80
H435C64 80 168.3 229.4 21 260c-5.9 1.2-18 0-18 0-2 0-3-1-3-3v-38C76 61 257 0
 435 0h399565z`,leftgroupunder:`M400000 262
H435C64 262 168.3 112.6 21 82c-5.9-1.2-18 0-18 0-2 0-3 1-3 3v38c76 158 257 219
 435 219h399565z`,leftharpoon:`M0 267c.7 5.3 3 10 7 14h399993v-40H93c3.3
-3.3 10.2-9.5 20.5-18.5s17.8-15.8 22.5-20.5c50.7-52 88-110.3 112-175 4-11.3 5
-18.3 3-21-1.3-4-7.3-6-18-6-8 0-13 .7-15 2s-4.7 6.7-8 16c-42 98.7-107.3 174.7
-196 228-6.7 4.7-10.7 8-12 10-1.3 2-2 5.7-2 11zm100-26v40h399900v-40z`,leftharpoonplus:`M0 267c.7 5.3 3 10 7 14h399993v-40H93c3.3-3.3 10.2-9.5
 20.5-18.5s17.8-15.8 22.5-20.5c50.7-52 88-110.3 112-175 4-11.3 5-18.3 3-21-1.3
-4-7.3-6-18-6-8 0-13 .7-15 2s-4.7 6.7-8 16c-42 98.7-107.3 174.7-196 228-6.7 4.7
-10.7 8-12 10-1.3 2-2 5.7-2 11zm100-26v40h399900v-40zM0 435v40h400000v-40z
m0 0v40h400000v-40z`,leftharpoondown:`M7 241c-4 4-6.333 8.667-7 14 0 5.333.667 9 2 11s5.333
 5.333 12 10c90.667 54 156 130 196 228 3.333 10.667 6.333 16.333 9 17 2 .667 5
 1 9 1h5c10.667 0 16.667-2 18-6 2-2.667 1-9.667-3-21-32-87.333-82.667-157.667
-152-211l-3-3h399907v-40zM93 281 H400000 v-40L7 241z`,leftharpoondownplus:`M7 435c-4 4-6.3 8.7-7 14 0 5.3.7 9 2 11s5.3 5.3 12
 10c90.7 54 156 130 196 228 3.3 10.7 6.3 16.3 9 17 2 .7 5 1 9 1h5c10.7 0 16.7
-2 18-6 2-2.7 1-9.7-3-21-32-87.3-82.7-157.7-152-211l-3-3h399907v-40H7zm93 0
v40h399900v-40zM0 241v40h399900v-40zm0 0v40h399900v-40z`,lefthook:`M400000 281 H103s-33-11.2-61-33.5S0 197.3 0 164s14.2-61.2 42.5
-83.5C70.8 58.2 104 47 142 47 c16.7 0 25 6.7 25 20 0 12-8.7 18.7-26 20-40 3.3
-68.7 15.7-86 37-10 12-15 25.3-15 40 0 22.7 9.8 40.7 29.5 54 19.7 13.3 43.5 21
 71.5 23h399859zM103 281v-40h399897v40z`,leftlinesegment:de("M40 281 V428 H0 V94 H40 V241 H400000 v40z"),leftbracketunder:de("M0 0 h120 V290 H399995 v120 H0z"),leftbracketover:de("M0 440 h120 V150 H399995 v-120 H0z"),leftmapsto:de("M40 281 V448H0V74H40V241H400000v40z"),leftToFrom:`M0 147h400000v40H0zm0 214c68 40 115.7 95.7 143 167h22c15.3 0 23
-.3 23-1 0-1.3-5.3-13.7-16-37-18-35.3-41.3-69-70-101l-7-8h399905v-40H95l7-8
c28.7-32 52-65.7 70-101 10.7-23.3 16-35.7 16-37 0-.7-7.7-1-23-1h-22C115.7 265.3
 68 321 0 361zm0-174v-40h399900v40zm100 154v40h399900v-40z`,longequal:de("M0 50 h400000 v40H0z m0 194h40000v40H0z"),midbrace:`M200428 334
c-100.7-8.3-195.3-44-280-108-55.3-42-101.7-93-139-153l-9-14c-2.7 4-5.7 8.7-9 14
-53.3 86.7-123.7 153-211 199-66.7 36-137.3 56.3-212 62H0V214h199568c178.3-11.7
 311.7-78.3 403-201 6-8 9.7-12 11-12 .7-.7 6.7-1 18-1s17.3.3 18 1c1.3 0 5 4 11
 12 44.7 59.3 101.3 106.3 170 141s145.3 54.3 229 60h199572v120z`,midbraceunder:`M199572 214
c100.7 8.3 195.3 44 280 108 55.3 42 101.7 93 139 153l9 14c2.7-4 5.7-8.7 9-14
 53.3-86.7 123.7-153 211-199 66.7-36 137.3-56.3 212-62h199568v120H200432c-178.3
 11.7-311.7 78.3-403 201-6 8-9.7 12-11 12-.7.7-6.7 1-18 1s-17.3-.3-18-1c-1.3 0
-5-4-11-12-44.7-59.3-101.3-106.3-170-141s-145.3-54.3-229-60H0V214z`,oiintSize1:`M512.6 71.6c272.6 0 320.3 106.8 320.3 178.2 0 70.8-47.7 177.6
-320.3 177.6S193.1 320.6 193.1 249.8c0-71.4 46.9-178.2 319.5-178.2z
m368.1 178.2c0-86.4-60.9-215.4-368.1-215.4-306.4 0-367.3 129-367.3 215.4 0 85.8
60.9 214.8 367.3 214.8 307.2 0 368.1-129 368.1-214.8z`,oiintSize2:`M757.8 100.1c384.7 0 451.1 137.6 451.1 230 0 91.3-66.4 228.8
-451.1 228.8-386.3 0-452.7-137.5-452.7-228.8 0-92.4 66.4-230 452.7-230z
m502.4 230c0-111.2-82.4-277.2-502.4-277.2s-504 166-504 277.2
c0 110 84 276 504 276s502.4-166 502.4-276z`,oiiintSize1:`M681.4 71.6c408.9 0 480.5 106.8 480.5 178.2 0 70.8-71.6 177.6
-480.5 177.6S202.1 320.6 202.1 249.8c0-71.4 70.5-178.2 479.3-178.2z
m525.8 178.2c0-86.4-86.8-215.4-525.7-215.4-437.9 0-524.7 129-524.7 215.4 0
85.8 86.8 214.8 524.7 214.8 438.9 0 525.7-129 525.7-214.8z`,oiiintSize2:`M1021.2 53c603.6 0 707.8 165.8 707.8 277.2 0 110-104.2 275.8
-707.8 275.8-606 0-710.2-165.8-710.2-275.8C311 218.8 415.2 53 1021.2 53z
m770.4 277.1c0-131.2-126.4-327.6-770.5-327.6S248.4 198.9 248.4 330.1
c0 130 128.8 326.4 772.7 326.4s770.5-196.4 770.5-326.4z`,rightarrow:`M0 241v40h399891c-47.3 35.3-84 78-110 128
-16.7 32-27.7 63.7-33 95 0 1.3-.2 2.7-.5 4-.3 1.3-.5 2.3-.5 3 0 7.3 6.7 11 20
 11 8 0 13.2-.8 15.5-2.5 2.3-1.7 4.2-5.5 5.5-11.5 2-13.3 5.7-27 11-41 14.7-44.7
 39-84.5 73-119.5s73.7-60.2 119-75.5c6-2 9-5.7 9-11s-3-9-9-11c-45.3-15.3-85
-40.5-119-75.5s-58.3-74.8-73-119.5c-4.7-14-8.3-27.3-11-40-1.3-6.7-3.2-10.8-5.5
-12.5-2.3-1.7-7.5-2.5-15.5-2.5-14 0-21 3.7-21 11 0 2 2 10.3 6 25 20.7 83.3 67
 151.7 139 205zm0 0v40h399900v-40z`,rightbrace:`M400000 542l
-6 6h-17c-12.7 0-19.3-.3-20-1-4-4-7.3-8.3-10-13-35.3-51.3-80.8-93.8-136.5-127.5
s-117.2-55.8-184.5-66.5c-.7 0-2-.3-4-1-18.7-2.7-76-4.3-172-5H0V214h399571l6 1
c124.7 8 235 61.7 331 161 31.3 33.3 59.7 72.7 85 118l7 13v35z`,rightbraceunder:`M399994 0l6 6v35l-6 11c-56 104-135.3 181.3-238 232-57.3
 28.7-117 45-179 50H-300V214h399897c43.3-7 81-15 113-26 100.7-33 179.7-91 237
-174 2.7-5 6-9 10-13 .7-1 7.3-1 20-1h17z`,rightgroup:`M0 80h399565c371 0 266.7 149.4 414 180 5.9 1.2 18 0 18 0 2 0
 3-1 3-3v-38c-76-158-257-219-435-219H0z`,rightgroupunder:`M0 262h399565c371 0 266.7-149.4 414-180 5.9-1.2 18 0 18
 0 2 0 3 1 3 3v38c-76 158-257 219-435 219H0z`,rightharpoon:`M0 241v40h399993c4.7-4.7 7-9.3 7-14 0-9.3
-3.7-15.3-11-18-92.7-56.7-159-133.7-199-231-3.3-9.3-6-14.7-8-16-2-1.3-7-2-15-2
-10.7 0-16.7 2-18 6-2 2.7-1 9.7 3 21 15.3 42 36.7 81.8 64 119.5 27.3 37.7 58
 69.2 92 94.5zm0 0v40h399900v-40z`,rightharpoonplus:`M0 241v40h399993c4.7-4.7 7-9.3 7-14 0-9.3-3.7-15.3-11
-18-92.7-56.7-159-133.7-199-231-3.3-9.3-6-14.7-8-16-2-1.3-7-2-15-2-10.7 0-16.7
 2-18 6-2 2.7-1 9.7 3 21 15.3 42 36.7 81.8 64 119.5 27.3 37.7 58 69.2 92 94.5z
m0 0v40h399900v-40z m100 194v40h399900v-40zm0 0v40h399900v-40z`,rightharpoondown:`M399747 511c0 7.3 6.7 11 20 11 8 0 13-.8 15-2.5s4.7-6.8
 8-15.5c40-94 99.3-166.3 178-217 13.3-8 20.3-12.3 21-13 5.3-3.3 8.5-5.8 9.5
-7.5 1-1.7 1.5-5.2 1.5-10.5s-2.3-10.3-7-15H0v40h399908c-34 25.3-64.7 57-92 95
-27.3 38-48.7 77.7-64 119-3.3 8.7-5 14-5 16zM0 241v40h399900v-40z`,rightharpoondownplus:`M399747 705c0 7.3 6.7 11 20 11 8 0 13-.8
 15-2.5s4.7-6.8 8-15.5c40-94 99.3-166.3 178-217 13.3-8 20.3-12.3 21-13 5.3-3.3
 8.5-5.8 9.5-7.5 1-1.7 1.5-5.2 1.5-10.5s-2.3-10.3-7-15H0v40h399908c-34 25.3
-64.7 57-92 95-27.3 38-48.7 77.7-64 119-3.3 8.7-5 14-5 16zM0 435v40h399900v-40z
m0-194v40h400000v-40zm0 0v40h400000v-40z`,righthook:`M399859 241c-764 0 0 0 0 0 40-3.3 68.7-15.7 86-37 10-12 15-25.3
 15-40 0-22.7-9.8-40.7-29.5-54-19.7-13.3-43.5-21-71.5-23-17.3-1.3-26-8-26-20 0
-13.3 8.7-20 26-20 38 0 71 11.2 99 33.5 0 0 7 5.6 21 16.7 14 11.2 21 33.5 21
 66.8s-14 61.2-42 83.5c-28 22.3-61 33.5-99 33.5L0 241z M0 281v-40h399859v40z`,rightlinesegment:de("M399960 241 V94 h40 V428 h-40 V281 H0 v-40z"),rightbracketunder:de("M399995 0 h-120 V290 H0 v120 H400000z"),rightbracketover:de("M399995 440 h-120 V150 H0 v-120 H399995z"),rightToFrom:`M400000 167c-70.7-42-118-97.7-142-167h-23c-15.3 0-23 .3-23
 1 0 1.3 5.3 13.7 16 37 18 35.3 41.3 69 70 101l7 8H0v40h399905l-7 8c-28.7 32
-52 65.7-70 101-10.7 23.3-16 35.7-16 37 0 .7 7.7 1 23 1h23c24-69.3 71.3-125 142
-167z M100 147v40h399900v-40zM0 341v40h399900v-40z`,twoheadleftarrow:`M0 167c68 40
 115.7 95.7 143 167h22c15.3 0 23-.3 23-1 0-1.3-5.3-13.7-16-37-18-35.3-41.3-69
-70-101l-7-8h125l9 7c50.7 39.3 85 86 103 140h46c0-4.7-6.3-18.7-19-42-18-35.3
-40-67.3-66-96l-9-9h399716v-40H284l9-9c26-28.7 48-60.7 66-96 12.7-23.333 19
-37.333 19-42h-46c-18 54-52.3 100.7-103 140l-9 7H95l7-8c28.7-32 52-65.7 70-101
 10.7-23.333 16-35.7 16-37 0-.7-7.7-1-23-1h-22C115.7 71.3 68 127 0 167z`,twoheadrightarrow:`M400000 167
c-68-40-115.7-95.7-143-167h-22c-15.3 0-23 .3-23 1 0 1.3 5.3 13.7 16 37 18 35.3
 41.3 69 70 101l7 8h-125l-9-7c-50.7-39.3-85-86-103-140h-46c0 4.7 6.3 18.7 19 42
 18 35.3 40 67.3 66 96l9 9H0v40h399716l-9 9c-26 28.7-48 60.7-66 96-12.7 23.333
-19 37.333-19 42h46c18-54 52.3-100.7 103-140l9-7h125l-7 8c-28.7 32-52 65.7-70
 101-10.7 23.333-16 35.7-16 37 0 .7 7.7 1 23 1h22c27.3-71.3 75-127 143-167z`,tilde1:`M200 55.538c-77 0-168 73.953-177 73.953-3 0-7
-2.175-9-5.437L2 97c-1-2-2-4-2-6 0-4 2-7 5-9l20-12C116 12 171 0 207 0c86 0
 114 68 191 68 78 0 168-68 177-68 4 0 7 2 9 5l12 19c1 2.175 2 4.35 2 6.525 0
 4.35-2 7.613-5 9.788l-19 13.05c-92 63.077-116.937 75.308-183 76.128
-68.267.847-113-73.952-191-73.952z`,tilde2:`M344 55.266c-142 0-300.638 81.316-311.5 86.418
-8.01 3.762-22.5 10.91-23.5 5.562L1 120c-1-2-1-3-1-4 0-5 3-9 8-10l18.4-9C160.9
 31.9 283 0 358 0c148 0 188 122 331 122s314-97 326-97c4 0 8 2 10 7l7 21.114
c1 2.14 1 3.21 1 4.28 0 5.347-3 9.626-7 10.696l-22.3 12.622C852.6 158.372 751
 181.476 676 181.476c-149 0-189-126.21-332-126.21z`,tilde3:`M786 59C457 59 32 175.242 13 175.242c-6 0-10-3.457
-11-10.37L.15 138c-1-7 3-12 10-13l19.2-6.4C378.4 40.7 634.3 0 804.3 0c337 0
 411.8 157 746.8 157 328 0 754-112 773-112 5 0 10 3 11 9l1 14.075c1 8.066-.697
 16.595-6.697 17.492l-21.052 7.31c-367.9 98.146-609.15 122.696-778.15 122.696
 -338 0-409-156.573-744-156.573z`,tilde4:`M786 58C457 58 32 177.487 13 177.487c-6 0-10-3.345
-11-10.035L.15 143c-1-7 3-12 10-13l22-6.7C381.2 35 637.15 0 807.15 0c337 0 409
 177 744 177 328 0 754-127 773-127 5 0 10 3 11 9l1 14.794c1 7.805-3 13.38-9
 14.495l-20.7 5.574c-366.85 99.79-607.3 139.372-776.3 139.372-338 0-409
 -175.236-744-175.236z`,vec:`M377 20c0-5.333 1.833-10 5.5-14S391 0 397 0c4.667 0 8.667 1.667 12 5
3.333 2.667 6.667 9 10 19 6.667 24.667 20.333 43.667 41 57 7.333 4.667 11
10.667 11 18 0 6-1 10-3 12s-6.667 5-14 9c-28.667 14.667-53.667 35.667-75 63
-1.333 1.333-3.167 3.5-5.5 6.5s-4 4.833-5 5.5c-1 .667-2.5 1.333-4.5 2s-4.333 1
-7 1c-4.667 0-9.167-1.833-13.5-5.5S337 184 337 178c0-12.667 15.667-32.333 47-59
H213l-171-1c-8.667-6-13-12.333-13-19 0-4.667 4.333-11.333 13-20h359
c-16-25.333-24-45-24-59z`,widehat1:`M529 0h5l519 115c5 1 9 5 9 10 0 1-1 2-1 3l-4 22
c-1 5-5 9-11 9h-2L532 67 19 159h-2c-5 0-9-4-11-9l-5-22c-1-6 2-12 8-13z`,widehat2:`M1181 0h2l1171 176c6 0 10 5 10 11l-2 23c-1 6-5 10
-11 10h-1L1182 67 15 220h-1c-6 0-10-4-11-10l-2-23c-1-6 4-11 10-11z`,widehat3:`M1181 0h2l1171 236c6 0 10 5 10 11l-2 23c-1 6-5 10
-11 10h-1L1182 67 15 280h-1c-6 0-10-4-11-10l-2-23c-1-6 4-11 10-11z`,widehat4:`M1181 0h2l1171 296c6 0 10 5 10 11l-2 23c-1 6-5 10
-11 10h-1L1182 67 15 340h-1c-6 0-10-4-11-10l-2-23c-1-6 4-11 10-11z`,widecheck1:`M529,159h5l519,-115c5,-1,9,-5,9,-10c0,-1,-1,-2,-1,-3l-4,-22c-1,
-5,-5,-9,-11,-9h-2l-512,92l-513,-92h-2c-5,0,-9,4,-11,9l-5,22c-1,6,2,12,8,13z`,widecheck2:`M1181,220h2l1171,-176c6,0,10,-5,10,-11l-2,-23c-1,-6,-5,-10,
-11,-10h-1l-1168,153l-1167,-153h-1c-6,0,-10,4,-11,10l-2,23c-1,6,4,11,10,11z`,widecheck3:`M1181,280h2l1171,-236c6,0,10,-5,10,-11l-2,-23c-1,-6,-5,-10,
-11,-10h-1l-1168,213l-1167,-213h-1c-6,0,-10,4,-11,10l-2,23c-1,6,4,11,10,11z`,widecheck4:`M1181,340h2l1171,-296c6,0,10,-5,10,-11l-2,-23c-1,-6,-5,-10,
-11,-10h-1l-1168,273l-1167,-273h-1c-6,0,-10,4,-11,10l-2,23c-1,6,4,11,10,11z`,baraboveleftarrow:`M400000 620h-399890l3 -3c68.7 -52.7 113.7 -120 135 -202
c4 -14.7 6 -23 6 -25c0 -7.3 -7 -11 -21 -11c-8 0 -13.2 0.8 -15.5 2.5
c-2.3 1.7 -4.2 5.8 -5.5 12.5c-1.3 4.7 -2.7 10.3 -4 17c-12 48.7 -34.8 92 -68.5 130
s-74.2 66.3 -121.5 85c-10 4 -16 7.7 -18 11c0 8.7 6 14.3 18 17c47.3 18.7 87.8 47
121.5 85s56.5 81.3 68.5 130c0.7 2 1.3 5 2 9s1.2 6.7 1.5 8c0.3 1.3 1 3.3 2 6
s2.2 4.5 3.5 5.5c1.3 1 3.3 1.8 6 2.5s6 1 10 1c14 0 21 -3.7 21 -11
c0 -2 -2 -10.3 -6 -25c-20 -79.3 -65 -146.7 -135 -202l-3 -3h399890z
M100 620v40h399900v-40z M0 241v40h399900v-40zM0 241v40h399900v-40z`,rightarrowabovebar:`M0 241v40h399891c-47.3 35.3-84 78-110 128-16.7 32
-27.7 63.7-33 95 0 1.3-.2 2.7-.5 4-.3 1.3-.5 2.3-.5 3 0 7.3 6.7 11 20 11 8 0
13.2-.8 15.5-2.5 2.3-1.7 4.2-5.5 5.5-11.5 2-13.3 5.7-27 11-41 14.7-44.7 39
-84.5 73-119.5s73.7-60.2 119-75.5c6-2 9-5.7 9-11s-3-9-9-11c-45.3-15.3-85-40.5
-119-75.5s-58.3-74.8-73-119.5c-4.7-14-8.3-27.3-11-40-1.3-6.7-3.2-10.8-5.5
-12.5-2.3-1.7-7.5-2.5-15.5-2.5-14 0-21 3.7-21 11 0 2 2 10.3 6 25 20.7 83.3 67
151.7 139 205zm96 379h399894v40H0zm0 0h399904v40H0z`,baraboveshortleftharpoon:`M507,435c-4,4,-6.3,8.7,-7,14c0,5.3,0.7,9,2,11
c1.3,2,5.3,5.3,12,10c90.7,54,156,130,196,228c3.3,10.7,6.3,16.3,9,17
c2,0.7,5,1,9,1c0,0,5,0,5,0c10.7,0,16.7,-2,18,-6c2,-2.7,1,-9.7,-3,-21
c-32,-87.3,-82.7,-157.7,-152,-211c0,0,-3,-3,-3,-3l399351,0l0,-40
c-398570,0,-399437,0,-399437,0z M593 435 v40 H399500 v-40z
M0 281 v-40 H399908 v40z M0 281 v-40 H399908 v40z`,rightharpoonaboveshortbar:`M0,241 l0,40c399126,0,399993,0,399993,0
c4.7,-4.7,7,-9.3,7,-14c0,-9.3,-3.7,-15.3,-11,-18c-92.7,-56.7,-159,-133.7,-199,
-231c-3.3,-9.3,-6,-14.7,-8,-16c-2,-1.3,-7,-2,-15,-2c-10.7,0,-16.7,2,-18,6
c-2,2.7,-1,9.7,3,21c15.3,42,36.7,81.8,64,119.5c27.3,37.7,58,69.2,92,94.5z
M0 241 v40 H399908 v-40z M0 475 v-40 H399500 v40z M0 475 v-40 H399500 v40z`,shortbaraboveleftharpoon:`M7,435c-4,4,-6.3,8.7,-7,14c0,5.3,0.7,9,2,11
c1.3,2,5.3,5.3,12,10c90.7,54,156,130,196,228c3.3,10.7,6.3,16.3,9,17c2,0.7,5,1,9,
1c0,0,5,0,5,0c10.7,0,16.7,-2,18,-6c2,-2.7,1,-9.7,-3,-21c-32,-87.3,-82.7,-157.7,
-152,-211c0,0,-3,-3,-3,-3l399907,0l0,-40c-399126,0,-399993,0,-399993,0z
M93 435 v40 H400000 v-40z M500 241 v40 H400000 v-40z M500 241 v40 H400000 v-40z`,shortrightharpoonabovebar:`M53,241l0,40c398570,0,399437,0,399437,0
c4.7,-4.7,7,-9.3,7,-14c0,-9.3,-3.7,-15.3,-11,-18c-92.7,-56.7,-159,-133.7,-199,
-231c-3.3,-9.3,-6,-14.7,-8,-16c-2,-1.3,-7,-2,-15,-2c-10.7,0,-16.7,2,-18,6
c-2,2.7,-1,9.7,3,21c15.3,42,36.7,81.8,64,119.5c27.3,37.7,58,69.2,92,94.5z
M500 241 v40 H399408 v-40z M500 435 v40 H400000 v-40z`},lh=function(e,t){switch(e){case"lbrack":return"M403 1759 V84 H666 V0 H319 V1759 v"+t+` v1759 v84 h347 v-84
H403z M403 1759 V0 H319 V1759 v`+t+" v1759 v84 h84z";case"rbrack":return"M347 1759 V0 H0 V84 H263 V1759 v"+t+` v1759 H0 v84 H347z
M347 1759 V0 H263 V1759 v`+t+" v1759 h84z";case"vert":return"M145 15 v585 v"+t+` v585 c2.667,10,9.667,15,21,15
c10,0,16.667,-5,20,-15 v-585 v`+-t+` v-585 c-2.667,-10,-9.667,-15,-21,-15
c-10,0,-16.667,5,-20,15z M188 15 H145 v585 v`+t+" v585 h43z";case"doublevert":return"M145 15 v585 v"+t+` v585 c2.667,10,9.667,15,21,15
c10,0,16.667,-5,20,-15 v-585 v`+-t+` v-585 c-2.667,-10,-9.667,-15,-21,-15
c-10,0,-16.667,5,-20,15z M188 15 H145 v585 v`+t+` v585 h43z
M367 15 v585 v`+t+` v585 c2.667,10,9.667,15,21,15
c10,0,16.667,-5,20,-15 v-585 v`+-t+` v-585 c-2.667,-10,-9.667,-15,-21,-15
c-10,0,-16.667,5,-20,15z M410 15 H367 v585 v`+t+" v585 h43z";case"lfloor":return"M319 602 V0 H403 V602 v"+t+` v1715 h263 v84 H319z
MM319 602 V0 H403 V602 v`+t+" v1715 H319z";case"rfloor":return"M319 602 V0 H403 V602 v"+t+` v1799 H0 v-84 H319z
MM319 602 V0 H403 V602 v`+t+" v1715 H319z";case"lceil":return"M403 1759 V84 H666 V0 H319 V1759 v"+t+` v602 h84z
M403 1759 V0 H319 V1759 v`+t+" v602 h84z";case"rceil":return"M347 1759 V0 H0 V84 H263 V1759 v"+t+` v602 h84z
M347 1759 V0 h-84 V1759 v`+t+" v602 h84z";case"lparen":return`M863,9c0,-2,-2,-5,-6,-9c0,0,-17,0,-17,0c-12.7,0,-19.3,0.3,-20,1
c-5.3,5.3,-10.3,11,-15,17c-242.7,294.7,-395.3,682,-458,1162c-21.3,163.3,-33.3,349,
-36,557 l0,`+(t+84)+`c0.2,6,0,26,0,60c2,159.3,10,310.7,24,454c53.3,528,210,
949.7,470,1265c4.7,6,9.7,11.7,15,17c0.7,0.7,7,1,19,1c0,0,18,0,18,0c4,-4,6,-7,6,-9
c0,-2.7,-3.3,-8.7,-10,-18c-135.3,-192.7,-235.5,-414.3,-300.5,-665c-65,-250.7,-102.5,
-544.7,-112.5,-882c-2,-104,-3,-167,-3,-189
l0,-`+(t+92)+`c0,-162.7,5.7,-314,17,-454c20.7,-272,63.7,-513,129,-723c65.3,
-210,155.3,-396.3,270,-559c6.7,-9.3,10,-15.3,10,-18z`;case"rparen":return`M76,0c-16.7,0,-25,3,-25,9c0,2,2,6.3,6,13c21.3,28.7,42.3,60.3,
63,95c96.7,156.7,172.8,332.5,228.5,527.5c55.7,195,92.8,416.5,111.5,664.5
c11.3,139.3,17,290.7,17,454c0,28,1.7,43,3.3,45l0,`+(t+9)+`
c-3,4,-3.3,16.7,-3.3,38c0,162,-5.7,313.7,-17,455c-18.7,248,-55.8,469.3,-111.5,664
c-55.7,194.7,-131.8,370.3,-228.5,527c-20.7,34.7,-41.7,66.3,-63,95c-2,3.3,-4,7,-6,11
c0,7.3,5.7,11,17,11c0,0,11,0,11,0c9.3,0,14.3,-0.3,15,-1c5.3,-5.3,10.3,-11,15,-17
c242.7,-294.7,395.3,-681.7,458,-1161c21.3,-164.7,33.3,-350.7,36,-558
l0,-`+(t+144)+`c-2,-159.3,-10,-310.7,-24,-454c-53.3,-528,-210,-949.7,
-470,-1265c-4.7,-6,-9.7,-11.7,-15,-17c-0.7,-0.7,-6.7,-1,-18,-1z`;default:throw new Error("Unknown stretchy delimiter.")}};function hh(a){return"toText"in a}class $t{constructor(e){this.children=void 0,this.classes=void 0,this.height=void 0,this.depth=void 0,this.maxFontSize=void 0,this.style=void 0,this.children=e,this.classes=[],this.height=0,this.depth=0,this.maxFontSize=0,this.style={}}hasClass(e){return this.classes.includes(e)}toNode(){for(var e=document.createDocumentFragment(),t=0;t<this.children.length;t++)e.appendChild(this.children[t].toNode());return e}toMarkup(){for(var e="",t=0;t<this.children.length;t++)e+=this.children[t].toMarkup();return e}toText(){return this.children.map(e=>{if(hh(e))return e.toText();throw new Error("Expected MathDomNode with toText, got "+e.constructor.name)}).join("")}}var tr={pt:1,mm:7227/2540,cm:7227/254,in:72.27,bp:803/800,pc:12,dd:1238/1157,cc:14856/1157,nd:685/642,nc:1370/107,sp:1/65536,px:803/800},ch={ex:!0,em:!0,mu:!0},ks=function(e){return typeof e!="string"&&(e=e.unit),e in tr||e in ch||e==="ex"},re=function(e,t){var r;if(e.unit in tr)r=tr[e.unit]/t.fontMetrics().ptPerEm/t.sizeMultiplier;else if(e.unit==="mu")r=t.fontMetrics().cssEmPerMu;else{var n;if(t.style.isTight()?n=t.havingStyle(t.style.text()):n=t,e.unit==="ex")r=n.fontMetrics().xHeight;else if(e.unit==="em")r=n.fontMetrics().quad;else throw new _("Invalid unit: '"+e.unit+"'");n!==t&&(r*=n.sizeMultiplier/t.sizeMultiplier)}return Math.min(e.number*r,t.maxSize)},E=function(e){return+e.toFixed(4)+"em"},it=function(e){return e.filter(t=>t).join(" ")},Rr=function(e){var t="";for(var r of Object.keys(e)){var n=e[r];n!==void 0&&(t+=Ol(r)+":"+n+";")}return t},Ss=function(e,t,r){if(this.classes=e||[],this.attributes={},this.height=0,this.depth=0,this.maxFontSize=0,this.style=r||{},t){t.style.isTight()&&this.classes.push("mtight");var n=t.getColor();n&&(this.style.color=n)}},As=function(e){var t=document.createElement(e);t.className=it(this.classes),Object.assign(t.style,this.style);for(var r of Object.keys(this.attributes))t.setAttribute(r,this.attributes[r]);for(var n=0;n<this.children.length;n++)t.appendChild(this.children[n].toNode());return t},dh=/[\s"'>/=\x00-\x1f]/,Ts=function(e){var t="<"+e;this.classes.length&&(t+=' class="'+pe(it(this.classes))+'"');var r=Rr(this.style);r&&(t+=' style="'+pe(r)+'"');for(var n of Object.keys(this.attributes)){if(dh.test(n))throw new _("Invalid attribute name '"+n+"'");t+=" "+n+'="'+pe(this.attributes[n])+'"'}t+=">";for(var s=0;s<this.children.length;s++)t+=this.children[s].toMarkup();return t+="</"+e+">",t};class It{constructor(e,t,r,n){this.children=void 0,this.attributes=void 0,this.classes=void 0,this.height=void 0,this.depth=void 0,this.width=void 0,this.maxFontSize=void 0,this.style=void 0,this.italic=void 0,Ss.call(this,e,r,n),this.children=t||[]}setAttribute(e,t){this.attributes[e]=t}hasClass(e){return this.classes.includes(e)}toNode(){return As.call(this,"span")}toMarkup(){return Ts.call(this,"span")}}class ba{constructor(e,t,r,n){this.children=void 0,this.attributes=void 0,this.classes=void 0,this.height=void 0,this.depth=void 0,this.maxFontSize=void 0,this.style=void 0,Ss.call(this,t,n),this.children=r||[],this.setAttribute("href",e)}setAttribute(e,t){this.attributes[e]=t}hasClass(e){return this.classes.includes(e)}toNode(){return As.call(this,"a")}toMarkup(){return Ts.call(this,"a")}}class uh{constructor(e,t,r){this.src=void 0,this.alt=void 0,this.classes=void 0,this.height=void 0,this.depth=void 0,this.maxFontSize=void 0,this.style=void 0,this.alt=t,this.src=e,this.classes=["mord"],this.height=0,this.depth=0,this.maxFontSize=0,this.style=r}hasClass(e){return this.classes.includes(e)}toNode(){var e=document.createElement("img");return e.src=this.src,e.alt=this.alt,e.className="mord",Object.assign(e.style,this.style),e}toMarkup(){var e='<img src="'+pe(this.src)+'"'+(' alt="'+pe(this.alt)+'"'),t=Rr(this.style);return t&&(e+=' style="'+pe(t)+'"'),e+="'/>",e}}var mh={î:"ı̂",ï:"ı̈",í:"ı́",ì:"ı̀"};class Me{constructor(e,t,r,n,s,o,h,c){this.text=void 0,this.height=void 0,this.depth=void 0,this.italic=void 0,this.skew=void 0,this.width=void 0,this.maxFontSize=void 0,this.classes=void 0,this.style=void 0,this.text=e,this.height=t||0,this.depth=r||0,this.italic=n||0,this.skew=s||0,this.width=o||0,this.classes=h||[],this.style=c||{},this.maxFontSize=0;var m=Ql(this.text.charCodeAt(0));m&&this.classes.push(m+"_fallback"),/[îïíì]/.test(this.text)&&(this.text=mh[this.text])}hasClass(e){return this.classes.includes(e)}toNode(){var e=document.createTextNode(this.text),t=null;return this.italic>0&&(t=document.createElement("span"),t.style.marginRight=E(this.italic)),this.classes.length>0&&(t=t||document.createElement("span"),t.className=it(this.classes)),Object.keys(this.style).length>0&&(t=t||document.createElement("span"),Object.assign(t.style,this.style)),t?(t.appendChild(e),t):e}toMarkup(){var e=!1,t="<span";this.classes.length&&(e=!0,t+=' class="',t+=pe(it(this.classes)),t+='"');var r="";this.italic>0&&(r+="margin-right:"+E(this.italic)+";"),r+=Rr(this.style),r&&(e=!0,t+=' style="'+pe(r)+'"');var n=pe(this.text);return e?(t+=">",t+=n,t+="</span>",t):n}}class Qe{constructor(e,t){this.children=void 0,this.attributes=void 0,this.children=e||[],this.attributes=t||{}}toNode(){var e="http://www.w3.org/2000/svg",t=document.createElementNS(e,"svg");for(var r of Object.keys(this.attributes))t.setAttribute(r,this.attributes[r]);for(var n=0;n<this.children.length;n++)t.appendChild(this.children[n].toNode());return t}toMarkup(){var e='<svg xmlns="http://www.w3.org/2000/svg"';for(var t of Object.keys(this.attributes))e+=" "+t+'="'+pe(this.attributes[t])+'"';e+=">";for(var r=0;r<this.children.length;r++)e+=this.children[r].toMarkup();return e+="</svg>",e}}class ot{constructor(e,t){this.pathName=void 0,this.alternate=void 0,this.pathName=e,this.alternate=t}toNode(){var e="http://www.w3.org/2000/svg",t=document.createElementNS(e,"path");return this.alternate?t.setAttribute("d",this.alternate):t.setAttribute("d",gn[this.pathName]),t}toMarkup(){return this.alternate?'<path d="'+pe(this.alternate)+'"/>':'<path d="'+pe(gn[this.pathName])+'"/>'}}class ar{constructor(e){this.attributes=void 0,this.attributes=e||{}}toNode(){var e="http://www.w3.org/2000/svg",t=document.createElementNS(e,"line");for(var r of Object.keys(this.attributes))t.setAttribute(r,this.attributes[r]);return t}toMarkup(){var e="<line";for(var t of Object.keys(this.attributes))e+=" "+t+'="'+pe(this.attributes[t])+'"';return e+="/>",e}}function ph(a){if(a instanceof Me)return a;throw new Error("Expected symbolNode but got "+String(a)+".")}function fh(a){if(a instanceof It)return a;throw new Error("Expected span<HtmlDomNode> but got "+String(a)+".")}var gh=a=>a instanceof It||a instanceof ba||a instanceof $t,Ne={"AMS-Regular":{32:[0,0,0,0,.25],65:[0,.68889,0,0,.72222],66:[0,.68889,0,0,.66667],67:[0,.68889,0,0,.72222],68:[0,.68889,0,0,.72222],69:[0,.68889,0,0,.66667],70:[0,.68889,0,0,.61111],71:[0,.68889,0,0,.77778],72:[0,.68889,0,0,.77778],73:[0,.68889,0,0,.38889],74:[.16667,.68889,0,0,.5],75:[0,.68889,0,0,.77778],76:[0,.68889,0,0,.66667],77:[0,.68889,0,0,.94445],78:[0,.68889,0,0,.72222],79:[.16667,.68889,0,0,.77778],80:[0,.68889,0,0,.61111],81:[.16667,.68889,0,0,.77778],82:[0,.68889,0,0,.72222],83:[0,.68889,0,0,.55556],84:[0,.68889,0,0,.66667],85:[0,.68889,0,0,.72222],86:[0,.68889,0,0,.72222],87:[0,.68889,0,0,1],88:[0,.68889,0,0,.72222],89:[0,.68889,0,0,.72222],90:[0,.68889,0,0,.66667],107:[0,.68889,0,0,.55556],160:[0,0,0,0,.25],165:[0,.675,.025,0,.75],174:[.15559,.69224,0,0,.94666],240:[0,.68889,0,0,.55556],295:[0,.68889,0,0,.54028],710:[0,.825,0,0,2.33334],732:[0,.9,0,0,2.33334],770:[0,.825,0,0,2.33334],771:[0,.9,0,0,2.33334],989:[.08167,.58167,0,0,.77778],1008:[0,.43056,.04028,0,.66667],8245:[0,.54986,0,0,.275],8463:[0,.68889,0,0,.54028],8487:[0,.68889,0,0,.72222],8498:[0,.68889,0,0,.55556],8502:[0,.68889,0,0,.66667],8503:[0,.68889,0,0,.44445],8504:[0,.68889,0,0,.66667],8513:[0,.68889,0,0,.63889],8592:[-.03598,.46402,0,0,.5],8594:[-.03598,.46402,0,0,.5],8602:[-.13313,.36687,0,0,1],8603:[-.13313,.36687,0,0,1],8606:[.01354,.52239,0,0,1],8608:[.01354,.52239,0,0,1],8610:[.01354,.52239,0,0,1.11111],8611:[.01354,.52239,0,0,1.11111],8619:[0,.54986,0,0,1],8620:[0,.54986,0,0,1],8621:[-.13313,.37788,0,0,1.38889],8622:[-.13313,.36687,0,0,1],8624:[0,.69224,0,0,.5],8625:[0,.69224,0,0,.5],8630:[0,.43056,0,0,1],8631:[0,.43056,0,0,1],8634:[.08198,.58198,0,0,.77778],8635:[.08198,.58198,0,0,.77778],8638:[.19444,.69224,0,0,.41667],8639:[.19444,.69224,0,0,.41667],8642:[.19444,.69224,0,0,.41667],8643:[.19444,.69224,0,0,.41667],8644:[.1808,.675,0,0,1],8646:[.1808,.675,0,0,1],8647:[.1808,.675,0,0,1],8648:[.19444,.69224,0,0,.83334],8649:[.1808,.675,0,0,1],8650:[.19444,.69224,0,0,.83334],8651:[.01354,.52239,0,0,1],8652:[.01354,.52239,0,0,1],8653:[-.13313,.36687,0,0,1],8654:[-.13313,.36687,0,0,1],8655:[-.13313,.36687,0,0,1],8666:[.13667,.63667,0,0,1],8667:[.13667,.63667,0,0,1],8669:[-.13313,.37788,0,0,1],8672:[-.064,.437,0,0,1.334],8674:[-.064,.437,0,0,1.334],8705:[0,.825,0,0,.5],8708:[0,.68889,0,0,.55556],8709:[.08167,.58167,0,0,.77778],8717:[0,.43056,0,0,.42917],8722:[-.03598,.46402,0,0,.5],8724:[.08198,.69224,0,0,.77778],8726:[.08167,.58167,0,0,.77778],8733:[0,.69224,0,0,.77778],8736:[0,.69224,0,0,.72222],8737:[0,.69224,0,0,.72222],8738:[.03517,.52239,0,0,.72222],8739:[.08167,.58167,0,0,.22222],8740:[.25142,.74111,0,0,.27778],8741:[.08167,.58167,0,0,.38889],8742:[.25142,.74111,0,0,.5],8756:[0,.69224,0,0,.66667],8757:[0,.69224,0,0,.66667],8764:[-.13313,.36687,0,0,.77778],8765:[-.13313,.37788,0,0,.77778],8769:[-.13313,.36687,0,0,.77778],8770:[-.03625,.46375,0,0,.77778],8774:[.30274,.79383,0,0,.77778],8776:[-.01688,.48312,0,0,.77778],8778:[.08167,.58167,0,0,.77778],8782:[.06062,.54986,0,0,.77778],8783:[.06062,.54986,0,0,.77778],8785:[.08198,.58198,0,0,.77778],8786:[.08198,.58198,0,0,.77778],8787:[.08198,.58198,0,0,.77778],8790:[0,.69224,0,0,.77778],8791:[.22958,.72958,0,0,.77778],8796:[.08198,.91667,0,0,.77778],8806:[.25583,.75583,0,0,.77778],8807:[.25583,.75583,0,0,.77778],8808:[.25142,.75726,0,0,.77778],8809:[.25142,.75726,0,0,.77778],8812:[.25583,.75583,0,0,.5],8814:[.20576,.70576,0,0,.77778],8815:[.20576,.70576,0,0,.77778],8816:[.30274,.79383,0,0,.77778],8817:[.30274,.79383,0,0,.77778],8818:[.22958,.72958,0,0,.77778],8819:[.22958,.72958,0,0,.77778],8822:[.1808,.675,0,0,.77778],8823:[.1808,.675,0,0,.77778],8828:[.13667,.63667,0,0,.77778],8829:[.13667,.63667,0,0,.77778],8830:[.22958,.72958,0,0,.77778],8831:[.22958,.72958,0,0,.77778],8832:[.20576,.70576,0,0,.77778],8833:[.20576,.70576,0,0,.77778],8840:[.30274,.79383,0,0,.77778],8841:[.30274,.79383,0,0,.77778],8842:[.13597,.63597,0,0,.77778],8843:[.13597,.63597,0,0,.77778],8847:[.03517,.54986,0,0,.77778],8848:[.03517,.54986,0,0,.77778],8858:[.08198,.58198,0,0,.77778],8859:[.08198,.58198,0,0,.77778],8861:[.08198,.58198,0,0,.77778],8862:[0,.675,0,0,.77778],8863:[0,.675,0,0,.77778],8864:[0,.675,0,0,.77778],8865:[0,.675,0,0,.77778],8872:[0,.69224,0,0,.61111],8873:[0,.69224,0,0,.72222],8874:[0,.69224,0,0,.88889],8876:[0,.68889,0,0,.61111],8877:[0,.68889,0,0,.61111],8878:[0,.68889,0,0,.72222],8879:[0,.68889,0,0,.72222],8882:[.03517,.54986,0,0,.77778],8883:[.03517,.54986,0,0,.77778],8884:[.13667,.63667,0,0,.77778],8885:[.13667,.63667,0,0,.77778],8888:[0,.54986,0,0,1.11111],8890:[.19444,.43056,0,0,.55556],8891:[.19444,.69224,0,0,.61111],8892:[.19444,.69224,0,0,.61111],8901:[0,.54986,0,0,.27778],8903:[.08167,.58167,0,0,.77778],8905:[.08167,.58167,0,0,.77778],8906:[.08167,.58167,0,0,.77778],8907:[0,.69224,0,0,.77778],8908:[0,.69224,0,0,.77778],8909:[-.03598,.46402,0,0,.77778],8910:[0,.54986,0,0,.76042],8911:[0,.54986,0,0,.76042],8912:[.03517,.54986,0,0,.77778],8913:[.03517,.54986,0,0,.77778],8914:[0,.54986,0,0,.66667],8915:[0,.54986,0,0,.66667],8916:[0,.69224,0,0,.66667],8918:[.0391,.5391,0,0,.77778],8919:[.0391,.5391,0,0,.77778],8920:[.03517,.54986,0,0,1.33334],8921:[.03517,.54986,0,0,1.33334],8922:[.38569,.88569,0,0,.77778],8923:[.38569,.88569,0,0,.77778],8926:[.13667,.63667,0,0,.77778],8927:[.13667,.63667,0,0,.77778],8928:[.30274,.79383,0,0,.77778],8929:[.30274,.79383,0,0,.77778],8934:[.23222,.74111,0,0,.77778],8935:[.23222,.74111,0,0,.77778],8936:[.23222,.74111,0,0,.77778],8937:[.23222,.74111,0,0,.77778],8938:[.20576,.70576,0,0,.77778],8939:[.20576,.70576,0,0,.77778],8940:[.30274,.79383,0,0,.77778],8941:[.30274,.79383,0,0,.77778],8994:[.19444,.69224,0,0,.77778],8995:[.19444,.69224,0,0,.77778],9416:[.15559,.69224,0,0,.90222],9484:[0,.69224,0,0,.5],9488:[0,.69224,0,0,.5],9492:[0,.37788,0,0,.5],9496:[0,.37788,0,0,.5],9585:[.19444,.68889,0,0,.88889],9586:[.19444,.74111,0,0,.88889],9632:[0,.675,0,0,.77778],9633:[0,.675,0,0,.77778],9650:[0,.54986,0,0,.72222],9651:[0,.54986,0,0,.72222],9654:[.03517,.54986,0,0,.77778],9660:[0,.54986,0,0,.72222],9661:[0,.54986,0,0,.72222],9664:[.03517,.54986,0,0,.77778],9674:[.11111,.69224,0,0,.66667],9733:[.19444,.69224,0,0,.94445],10003:[0,.69224,0,0,.83334],10016:[0,.69224,0,0,.83334],10731:[.11111,.69224,0,0,.66667],10846:[.19444,.75583,0,0,.61111],10877:[.13667,.63667,0,0,.77778],10878:[.13667,.63667,0,0,.77778],10885:[.25583,.75583,0,0,.77778],10886:[.25583,.75583,0,0,.77778],10887:[.13597,.63597,0,0,.77778],10888:[.13597,.63597,0,0,.77778],10889:[.26167,.75726,0,0,.77778],10890:[.26167,.75726,0,0,.77778],10891:[.48256,.98256,0,0,.77778],10892:[.48256,.98256,0,0,.77778],10901:[.13667,.63667,0,0,.77778],10902:[.13667,.63667,0,0,.77778],10933:[.25142,.75726,0,0,.77778],10934:[.25142,.75726,0,0,.77778],10935:[.26167,.75726,0,0,.77778],10936:[.26167,.75726,0,0,.77778],10937:[.26167,.75726,0,0,.77778],10938:[.26167,.75726,0,0,.77778],10949:[.25583,.75583,0,0,.77778],10950:[.25583,.75583,0,0,.77778],10955:[.28481,.79383,0,0,.77778],10956:[.28481,.79383,0,0,.77778],57350:[.08167,.58167,0,0,.22222],57351:[.08167,.58167,0,0,.38889],57352:[.08167,.58167,0,0,.77778],57353:[0,.43056,.04028,0,.66667],57356:[.25142,.75726,0,0,.77778],57357:[.25142,.75726,0,0,.77778],57358:[.41951,.91951,0,0,.77778],57359:[.30274,.79383,0,0,.77778],57360:[.30274,.79383,0,0,.77778],57361:[.41951,.91951,0,0,.77778],57366:[.25142,.75726,0,0,.77778],57367:[.25142,.75726,0,0,.77778],57368:[.25142,.75726,0,0,.77778],57369:[.25142,.75726,0,0,.77778],57370:[.13597,.63597,0,0,.77778],57371:[.13597,.63597,0,0,.77778]},"Caligraphic-Regular":{32:[0,0,0,0,.25],65:[0,.68333,0,.19445,.79847],66:[0,.68333,.03041,.13889,.65681],67:[0,.68333,.05834,.13889,.52653],68:[0,.68333,.02778,.08334,.77139],69:[0,.68333,.08944,.11111,.52778],70:[0,.68333,.09931,.11111,.71875],71:[.09722,.68333,.0593,.11111,.59487],72:[0,.68333,.00965,.11111,.84452],73:[0,.68333,.07382,0,.54452],74:[.09722,.68333,.18472,.16667,.67778],75:[0,.68333,.01445,.05556,.76195],76:[0,.68333,0,.13889,.68972],77:[0,.68333,0,.13889,1.2009],78:[0,.68333,.14736,.08334,.82049],79:[0,.68333,.02778,.11111,.79611],80:[0,.68333,.08222,.08334,.69556],81:[.09722,.68333,0,.11111,.81667],82:[0,.68333,0,.08334,.8475],83:[0,.68333,.075,.13889,.60556],84:[0,.68333,.25417,0,.54464],85:[0,.68333,.09931,.08334,.62583],86:[0,.68333,.08222,0,.61278],87:[0,.68333,.08222,.08334,.98778],88:[0,.68333,.14643,.13889,.7133],89:[.09722,.68333,.08222,.08334,.66834],90:[0,.68333,.07944,.13889,.72473],160:[0,0,0,0,.25]},"Fraktur-Regular":{32:[0,0,0,0,.25],33:[0,.69141,0,0,.29574],34:[0,.69141,0,0,.21471],38:[0,.69141,0,0,.73786],39:[0,.69141,0,0,.21201],40:[.24982,.74947,0,0,.38865],41:[.24982,.74947,0,0,.38865],42:[0,.62119,0,0,.27764],43:[.08319,.58283,0,0,.75623],44:[0,.10803,0,0,.27764],45:[.08319,.58283,0,0,.75623],46:[0,.10803,0,0,.27764],47:[.24982,.74947,0,0,.50181],48:[0,.47534,0,0,.50181],49:[0,.47534,0,0,.50181],50:[0,.47534,0,0,.50181],51:[.18906,.47534,0,0,.50181],52:[.18906,.47534,0,0,.50181],53:[.18906,.47534,0,0,.50181],54:[0,.69141,0,0,.50181],55:[.18906,.47534,0,0,.50181],56:[0,.69141,0,0,.50181],57:[.18906,.47534,0,0,.50181],58:[0,.47534,0,0,.21606],59:[.12604,.47534,0,0,.21606],61:[-.13099,.36866,0,0,.75623],63:[0,.69141,0,0,.36245],65:[0,.69141,0,0,.7176],66:[0,.69141,0,0,.88397],67:[0,.69141,0,0,.61254],68:[0,.69141,0,0,.83158],69:[0,.69141,0,0,.66278],70:[.12604,.69141,0,0,.61119],71:[0,.69141,0,0,.78539],72:[.06302,.69141,0,0,.7203],73:[0,.69141,0,0,.55448],74:[.12604,.69141,0,0,.55231],75:[0,.69141,0,0,.66845],76:[0,.69141,0,0,.66602],77:[0,.69141,0,0,1.04953],78:[0,.69141,0,0,.83212],79:[0,.69141,0,0,.82699],80:[.18906,.69141,0,0,.82753],81:[.03781,.69141,0,0,.82699],82:[0,.69141,0,0,.82807],83:[0,.69141,0,0,.82861],84:[0,.69141,0,0,.66899],85:[0,.69141,0,0,.64576],86:[0,.69141,0,0,.83131],87:[0,.69141,0,0,1.04602],88:[0,.69141,0,0,.71922],89:[.18906,.69141,0,0,.83293],90:[.12604,.69141,0,0,.60201],91:[.24982,.74947,0,0,.27764],93:[.24982,.74947,0,0,.27764],94:[0,.69141,0,0,.49965],97:[0,.47534,0,0,.50046],98:[0,.69141,0,0,.51315],99:[0,.47534,0,0,.38946],100:[0,.62119,0,0,.49857],101:[0,.47534,0,0,.40053],102:[.18906,.69141,0,0,.32626],103:[.18906,.47534,0,0,.5037],104:[.18906,.69141,0,0,.52126],105:[0,.69141,0,0,.27899],106:[0,.69141,0,0,.28088],107:[0,.69141,0,0,.38946],108:[0,.69141,0,0,.27953],109:[0,.47534,0,0,.76676],110:[0,.47534,0,0,.52666],111:[0,.47534,0,0,.48885],112:[.18906,.52396,0,0,.50046],113:[.18906,.47534,0,0,.48912],114:[0,.47534,0,0,.38919],115:[0,.47534,0,0,.44266],116:[0,.62119,0,0,.33301],117:[0,.47534,0,0,.5172],118:[0,.52396,0,0,.5118],119:[0,.52396,0,0,.77351],120:[.18906,.47534,0,0,.38865],121:[.18906,.47534,0,0,.49884],122:[.18906,.47534,0,0,.39054],160:[0,0,0,0,.25],8216:[0,.69141,0,0,.21471],8217:[0,.69141,0,0,.21471],58112:[0,.62119,0,0,.49749],58113:[0,.62119,0,0,.4983],58114:[.18906,.69141,0,0,.33328],58115:[.18906,.69141,0,0,.32923],58116:[.18906,.47534,0,0,.50343],58117:[0,.69141,0,0,.33301],58118:[0,.62119,0,0,.33409],58119:[0,.47534,0,0,.50073]},"Main-Bold":{32:[0,0,0,0,.25],33:[0,.69444,0,0,.35],34:[0,.69444,0,0,.60278],35:[.19444,.69444,0,0,.95833],36:[.05556,.75,0,0,.575],37:[.05556,.75,0,0,.95833],38:[0,.69444,0,0,.89444],39:[0,.69444,0,0,.31944],40:[.25,.75,0,0,.44722],41:[.25,.75,0,0,.44722],42:[0,.75,0,0,.575],43:[.13333,.63333,0,0,.89444],44:[.19444,.15556,0,0,.31944],45:[0,.44444,0,0,.38333],46:[0,.15556,0,0,.31944],47:[.25,.75,0,0,.575],48:[0,.64444,0,0,.575],49:[0,.64444,0,0,.575],50:[0,.64444,0,0,.575],51:[0,.64444,0,0,.575],52:[0,.64444,0,0,.575],53:[0,.64444,0,0,.575],54:[0,.64444,0,0,.575],55:[0,.64444,0,0,.575],56:[0,.64444,0,0,.575],57:[0,.64444,0,0,.575],58:[0,.44444,0,0,.31944],59:[.19444,.44444,0,0,.31944],60:[.08556,.58556,0,0,.89444],61:[-.10889,.39111,0,0,.89444],62:[.08556,.58556,0,0,.89444],63:[0,.69444,0,0,.54305],64:[0,.69444,0,0,.89444],65:[0,.68611,0,0,.86944],66:[0,.68611,0,0,.81805],67:[0,.68611,0,0,.83055],68:[0,.68611,0,0,.88194],69:[0,.68611,0,0,.75555],70:[0,.68611,0,0,.72361],71:[0,.68611,0,0,.90416],72:[0,.68611,0,0,.9],73:[0,.68611,0,0,.43611],74:[0,.68611,0,0,.59444],75:[0,.68611,0,0,.90138],76:[0,.68611,0,0,.69166],77:[0,.68611,0,0,1.09166],78:[0,.68611,0,0,.9],79:[0,.68611,0,0,.86388],80:[0,.68611,0,0,.78611],81:[.19444,.68611,0,0,.86388],82:[0,.68611,0,0,.8625],83:[0,.68611,0,0,.63889],84:[0,.68611,0,0,.8],85:[0,.68611,0,0,.88472],86:[0,.68611,.01597,0,.86944],87:[0,.68611,.01597,0,1.18888],88:[0,.68611,0,0,.86944],89:[0,.68611,.02875,0,.86944],90:[0,.68611,0,0,.70277],91:[.25,.75,0,0,.31944],92:[.25,.75,0,0,.575],93:[.25,.75,0,0,.31944],94:[0,.69444,0,0,.575],95:[.31,.13444,.03194,0,.575],97:[0,.44444,0,0,.55902],98:[0,.69444,0,0,.63889],99:[0,.44444,0,0,.51111],100:[0,.69444,0,0,.63889],101:[0,.44444,0,0,.52708],102:[0,.69444,.10903,0,.35139],103:[.19444,.44444,.01597,0,.575],104:[0,.69444,0,0,.63889],105:[0,.69444,0,0,.31944],106:[.19444,.69444,0,0,.35139],107:[0,.69444,0,0,.60694],108:[0,.69444,0,0,.31944],109:[0,.44444,0,0,.95833],110:[0,.44444,0,0,.63889],111:[0,.44444,0,0,.575],112:[.19444,.44444,0,0,.63889],113:[.19444,.44444,0,0,.60694],114:[0,.44444,0,0,.47361],115:[0,.44444,0,0,.45361],116:[0,.63492,0,0,.44722],117:[0,.44444,0,0,.63889],118:[0,.44444,.01597,0,.60694],119:[0,.44444,.01597,0,.83055],120:[0,.44444,0,0,.60694],121:[.19444,.44444,.01597,0,.60694],122:[0,.44444,0,0,.51111],123:[.25,.75,0,0,.575],124:[.25,.75,0,0,.31944],125:[.25,.75,0,0,.575],126:[.35,.34444,0,0,.575],160:[0,0,0,0,.25],163:[0,.69444,0,0,.86853],168:[0,.69444,0,0,.575],172:[0,.44444,0,0,.76666],176:[0,.69444,0,0,.86944],177:[.13333,.63333,0,0,.89444],184:[.17014,0,0,0,.51111],198:[0,.68611,0,0,1.04166],215:[.13333,.63333,0,0,.89444],216:[.04861,.73472,0,0,.89444],223:[0,.69444,0,0,.59722],230:[0,.44444,0,0,.83055],247:[.13333,.63333,0,0,.89444],248:[.09722,.54167,0,0,.575],305:[0,.44444,0,0,.31944],338:[0,.68611,0,0,1.16944],339:[0,.44444,0,0,.89444],567:[.19444,.44444,0,0,.35139],710:[0,.69444,0,0,.575],711:[0,.63194,0,0,.575],713:[0,.59611,0,0,.575],714:[0,.69444,0,0,.575],715:[0,.69444,0,0,.575],728:[0,.69444,0,0,.575],729:[0,.69444,0,0,.31944],730:[0,.69444,0,0,.86944],732:[0,.69444,0,0,.575],733:[0,.69444,0,0,.575],915:[0,.68611,0,0,.69166],916:[0,.68611,0,0,.95833],920:[0,.68611,0,0,.89444],923:[0,.68611,0,0,.80555],926:[0,.68611,0,0,.76666],928:[0,.68611,0,0,.9],931:[0,.68611,0,0,.83055],933:[0,.68611,0,0,.89444],934:[0,.68611,0,0,.83055],936:[0,.68611,0,0,.89444],937:[0,.68611,0,0,.83055],8211:[0,.44444,.03194,0,.575],8212:[0,.44444,.03194,0,1.14999],8216:[0,.69444,0,0,.31944],8217:[0,.69444,0,0,.31944],8220:[0,.69444,0,0,.60278],8221:[0,.69444,0,0,.60278],8224:[.19444,.69444,0,0,.51111],8225:[.19444,.69444,0,0,.51111],8242:[0,.55556,0,0,.34444],8407:[0,.72444,.15486,0,.575],8463:[0,.69444,0,0,.66759],8465:[0,.69444,0,0,.83055],8467:[0,.69444,0,0,.47361],8472:[.19444,.44444,0,0,.74027],8476:[0,.69444,0,0,.83055],8501:[0,.69444,0,0,.70277],8592:[-.10889,.39111,0,0,1.14999],8593:[.19444,.69444,0,0,.575],8594:[-.10889,.39111,0,0,1.14999],8595:[.19444,.69444,0,0,.575],8596:[-.10889,.39111,0,0,1.14999],8597:[.25,.75,0,0,.575],8598:[.19444,.69444,0,0,1.14999],8599:[.19444,.69444,0,0,1.14999],8600:[.19444,.69444,0,0,1.14999],8601:[.19444,.69444,0,0,1.14999],8636:[-.10889,.39111,0,0,1.14999],8637:[-.10889,.39111,0,0,1.14999],8640:[-.10889,.39111,0,0,1.14999],8641:[-.10889,.39111,0,0,1.14999],8656:[-.10889,.39111,0,0,1.14999],8657:[.19444,.69444,0,0,.70277],8658:[-.10889,.39111,0,0,1.14999],8659:[.19444,.69444,0,0,.70277],8660:[-.10889,.39111,0,0,1.14999],8661:[.25,.75,0,0,.70277],8704:[0,.69444,0,0,.63889],8706:[0,.69444,.06389,0,.62847],8707:[0,.69444,0,0,.63889],8709:[.05556,.75,0,0,.575],8711:[0,.68611,0,0,.95833],8712:[.08556,.58556,0,0,.76666],8715:[.08556,.58556,0,0,.76666],8722:[.13333,.63333,0,0,.89444],8723:[.13333,.63333,0,0,.89444],8725:[.25,.75,0,0,.575],8726:[.25,.75,0,0,.575],8727:[-.02778,.47222,0,0,.575],8728:[-.02639,.47361,0,0,.575],8729:[-.02639,.47361,0,0,.575],8730:[.18,.82,0,0,.95833],8733:[0,.44444,0,0,.89444],8734:[0,.44444,0,0,1.14999],8736:[0,.69224,0,0,.72222],8739:[.25,.75,0,0,.31944],8741:[.25,.75,0,0,.575],8743:[0,.55556,0,0,.76666],8744:[0,.55556,0,0,.76666],8745:[0,.55556,0,0,.76666],8746:[0,.55556,0,0,.76666],8747:[.19444,.69444,.12778,0,.56875],8764:[-.10889,.39111,0,0,.89444],8768:[.19444,.69444,0,0,.31944],8771:[.00222,.50222,0,0,.89444],8773:[.027,.638,0,0,.894],8776:[.02444,.52444,0,0,.89444],8781:[.00222,.50222,0,0,.89444],8801:[.00222,.50222,0,0,.89444],8804:[.19667,.69667,0,0,.89444],8805:[.19667,.69667,0,0,.89444],8810:[.08556,.58556,0,0,1.14999],8811:[.08556,.58556,0,0,1.14999],8826:[.08556,.58556,0,0,.89444],8827:[.08556,.58556,0,0,.89444],8834:[.08556,.58556,0,0,.89444],8835:[.08556,.58556,0,0,.89444],8838:[.19667,.69667,0,0,.89444],8839:[.19667,.69667,0,0,.89444],8846:[0,.55556,0,0,.76666],8849:[.19667,.69667,0,0,.89444],8850:[.19667,.69667,0,0,.89444],8851:[0,.55556,0,0,.76666],8852:[0,.55556,0,0,.76666],8853:[.13333,.63333,0,0,.89444],8854:[.13333,.63333,0,0,.89444],8855:[.13333,.63333,0,0,.89444],8856:[.13333,.63333,0,0,.89444],8857:[.13333,.63333,0,0,.89444],8866:[0,.69444,0,0,.70277],8867:[0,.69444,0,0,.70277],8868:[0,.69444,0,0,.89444],8869:[0,.69444,0,0,.89444],8900:[-.02639,.47361,0,0,.575],8901:[-.02639,.47361,0,0,.31944],8902:[-.02778,.47222,0,0,.575],8968:[.25,.75,0,0,.51111],8969:[.25,.75,0,0,.51111],8970:[.25,.75,0,0,.51111],8971:[.25,.75,0,0,.51111],8994:[-.13889,.36111,0,0,1.14999],8995:[-.13889,.36111,0,0,1.14999],9651:[.19444,.69444,0,0,1.02222],9657:[-.02778,.47222,0,0,.575],9661:[.19444,.69444,0,0,1.02222],9667:[-.02778,.47222,0,0,.575],9711:[.19444,.69444,0,0,1.14999],9824:[.12963,.69444,0,0,.89444],9825:[.12963,.69444,0,0,.89444],9826:[.12963,.69444,0,0,.89444],9827:[.12963,.69444,0,0,.89444],9837:[0,.75,0,0,.44722],9838:[.19444,.69444,0,0,.44722],9839:[.19444,.69444,0,0,.44722],10216:[.25,.75,0,0,.44722],10217:[.25,.75,0,0,.44722],10815:[0,.68611,0,0,.9],10927:[.19667,.69667,0,0,.89444],10928:[.19667,.69667,0,0,.89444],57376:[.19444,.69444,0,0,0]},"Main-BoldItalic":{32:[0,0,0,0,.25],33:[0,.69444,.11417,0,.38611],34:[0,.69444,.07939,0,.62055],35:[.19444,.69444,.06833,0,.94444],37:[.05556,.75,.12861,0,.94444],38:[0,.69444,.08528,0,.88555],39:[0,.69444,.12945,0,.35555],40:[.25,.75,.15806,0,.47333],41:[.25,.75,.03306,0,.47333],42:[0,.75,.14333,0,.59111],43:[.10333,.60333,.03306,0,.88555],44:[.19444,.14722,0,0,.35555],45:[0,.44444,.02611,0,.41444],46:[0,.14722,0,0,.35555],47:[.25,.75,.15806,0,.59111],48:[0,.64444,.13167,0,.59111],49:[0,.64444,.13167,0,.59111],50:[0,.64444,.13167,0,.59111],51:[0,.64444,.13167,0,.59111],52:[.19444,.64444,.13167,0,.59111],53:[0,.64444,.13167,0,.59111],54:[0,.64444,.13167,0,.59111],55:[.19444,.64444,.13167,0,.59111],56:[0,.64444,.13167,0,.59111],57:[0,.64444,.13167,0,.59111],58:[0,.44444,.06695,0,.35555],59:[.19444,.44444,.06695,0,.35555],61:[-.10889,.39111,.06833,0,.88555],63:[0,.69444,.11472,0,.59111],64:[0,.69444,.09208,0,.88555],65:[0,.68611,0,0,.86555],66:[0,.68611,.0992,0,.81666],67:[0,.68611,.14208,0,.82666],68:[0,.68611,.09062,0,.87555],69:[0,.68611,.11431,0,.75666],70:[0,.68611,.12903,0,.72722],71:[0,.68611,.07347,0,.89527],72:[0,.68611,.17208,0,.8961],73:[0,.68611,.15681,0,.47166],74:[0,.68611,.145,0,.61055],75:[0,.68611,.14208,0,.89499],76:[0,.68611,0,0,.69777],77:[0,.68611,.17208,0,1.07277],78:[0,.68611,.17208,0,.8961],79:[0,.68611,.09062,0,.85499],80:[0,.68611,.0992,0,.78721],81:[.19444,.68611,.09062,0,.85499],82:[0,.68611,.02559,0,.85944],83:[0,.68611,.11264,0,.64999],84:[0,.68611,.12903,0,.7961],85:[0,.68611,.17208,0,.88083],86:[0,.68611,.18625,0,.86555],87:[0,.68611,.18625,0,1.15999],88:[0,.68611,.15681,0,.86555],89:[0,.68611,.19803,0,.86555],90:[0,.68611,.14208,0,.70888],91:[.25,.75,.1875,0,.35611],93:[.25,.75,.09972,0,.35611],94:[0,.69444,.06709,0,.59111],95:[.31,.13444,.09811,0,.59111],97:[0,.44444,.09426,0,.59111],98:[0,.69444,.07861,0,.53222],99:[0,.44444,.05222,0,.53222],100:[0,.69444,.10861,0,.59111],101:[0,.44444,.085,0,.53222],102:[.19444,.69444,.21778,0,.4],103:[.19444,.44444,.105,0,.53222],104:[0,.69444,.09426,0,.59111],105:[0,.69326,.11387,0,.35555],106:[.19444,.69326,.1672,0,.35555],107:[0,.69444,.11111,0,.53222],108:[0,.69444,.10861,0,.29666],109:[0,.44444,.09426,0,.94444],110:[0,.44444,.09426,0,.64999],111:[0,.44444,.07861,0,.59111],112:[.19444,.44444,.07861,0,.59111],113:[.19444,.44444,.105,0,.53222],114:[0,.44444,.11111,0,.50167],115:[0,.44444,.08167,0,.48694],116:[0,.63492,.09639,0,.385],117:[0,.44444,.09426,0,.62055],118:[0,.44444,.11111,0,.53222],119:[0,.44444,.11111,0,.76777],120:[0,.44444,.12583,0,.56055],121:[.19444,.44444,.105,0,.56166],122:[0,.44444,.13889,0,.49055],126:[.35,.34444,.11472,0,.59111],160:[0,0,0,0,.25],168:[0,.69444,.11473,0,.59111],176:[0,.69444,0,0,.94888],184:[.17014,0,0,0,.53222],198:[0,.68611,.11431,0,1.02277],216:[.04861,.73472,.09062,0,.88555],223:[.19444,.69444,.09736,0,.665],230:[0,.44444,.085,0,.82666],248:[.09722,.54167,.09458,0,.59111],305:[0,.44444,.09426,0,.35555],338:[0,.68611,.11431,0,1.14054],339:[0,.44444,.085,0,.82666],567:[.19444,.44444,.04611,0,.385],710:[0,.69444,.06709,0,.59111],711:[0,.63194,.08271,0,.59111],713:[0,.59444,.10444,0,.59111],714:[0,.69444,.08528,0,.59111],715:[0,.69444,0,0,.59111],728:[0,.69444,.10333,0,.59111],729:[0,.69444,.12945,0,.35555],730:[0,.69444,0,0,.94888],732:[0,.69444,.11472,0,.59111],733:[0,.69444,.11472,0,.59111],915:[0,.68611,.12903,0,.69777],916:[0,.68611,0,0,.94444],920:[0,.68611,.09062,0,.88555],923:[0,.68611,0,0,.80666],926:[0,.68611,.15092,0,.76777],928:[0,.68611,.17208,0,.8961],931:[0,.68611,.11431,0,.82666],933:[0,.68611,.10778,0,.88555],934:[0,.68611,.05632,0,.82666],936:[0,.68611,.10778,0,.88555],937:[0,.68611,.0992,0,.82666],8211:[0,.44444,.09811,0,.59111],8212:[0,.44444,.09811,0,1.18221],8216:[0,.69444,.12945,0,.35555],8217:[0,.69444,.12945,0,.35555],8220:[0,.69444,.16772,0,.62055],8221:[0,.69444,.07939,0,.62055]},"Main-Italic":{32:[0,0,0,0,.25],33:[0,.69444,.12417,0,.30667],34:[0,.69444,.06961,0,.51444],35:[.19444,.69444,.06616,0,.81777],37:[.05556,.75,.13639,0,.81777],38:[0,.69444,.09694,0,.76666],39:[0,.69444,.12417,0,.30667],40:[.25,.75,.16194,0,.40889],41:[.25,.75,.03694,0,.40889],42:[0,.75,.14917,0,.51111],43:[.05667,.56167,.03694,0,.76666],44:[.19444,.10556,0,0,.30667],45:[0,.43056,.02826,0,.35778],46:[0,.10556,0,0,.30667],47:[.25,.75,.16194,0,.51111],48:[0,.64444,.13556,0,.51111],49:[0,.64444,.13556,0,.51111],50:[0,.64444,.13556,0,.51111],51:[0,.64444,.13556,0,.51111],52:[.19444,.64444,.13556,0,.51111],53:[0,.64444,.13556,0,.51111],54:[0,.64444,.13556,0,.51111],55:[.19444,.64444,.13556,0,.51111],56:[0,.64444,.13556,0,.51111],57:[0,.64444,.13556,0,.51111],58:[0,.43056,.0582,0,.30667],59:[.19444,.43056,.0582,0,.30667],61:[-.13313,.36687,.06616,0,.76666],63:[0,.69444,.1225,0,.51111],64:[0,.69444,.09597,0,.76666],65:[0,.68333,0,0,.74333],66:[0,.68333,.10257,0,.70389],67:[0,.68333,.14528,0,.71555],68:[0,.68333,.09403,0,.755],69:[0,.68333,.12028,0,.67833],70:[0,.68333,.13305,0,.65277],71:[0,.68333,.08722,0,.77361],72:[0,.68333,.16389,0,.74333],73:[0,.68333,.15806,0,.38555],74:[0,.68333,.14028,0,.525],75:[0,.68333,.14528,0,.76888],76:[0,.68333,0,0,.62722],77:[0,.68333,.16389,0,.89666],78:[0,.68333,.16389,0,.74333],79:[0,.68333,.09403,0,.76666],80:[0,.68333,.10257,0,.67833],81:[.19444,.68333,.09403,0,.76666],82:[0,.68333,.03868,0,.72944],83:[0,.68333,.11972,0,.56222],84:[0,.68333,.13305,0,.71555],85:[0,.68333,.16389,0,.74333],86:[0,.68333,.18361,0,.74333],87:[0,.68333,.18361,0,.99888],88:[0,.68333,.15806,0,.74333],89:[0,.68333,.19383,0,.74333],90:[0,.68333,.14528,0,.61333],91:[.25,.75,.1875,0,.30667],93:[.25,.75,.10528,0,.30667],94:[0,.69444,.06646,0,.51111],95:[.31,.12056,.09208,0,.51111],97:[0,.43056,.07671,0,.51111],98:[0,.69444,.06312,0,.46],99:[0,.43056,.05653,0,.46],100:[0,.69444,.10333,0,.51111],101:[0,.43056,.07514,0,.46],102:[.19444,.69444,.21194,0,.30667],103:[.19444,.43056,.08847,0,.46],104:[0,.69444,.07671,0,.51111],105:[0,.65536,.1019,0,.30667],106:[.19444,.65536,.14467,0,.30667],107:[0,.69444,.10764,0,.46],108:[0,.69444,.10333,0,.25555],109:[0,.43056,.07671,0,.81777],110:[0,.43056,.07671,0,.56222],111:[0,.43056,.06312,0,.51111],112:[.19444,.43056,.06312,0,.51111],113:[.19444,.43056,.08847,0,.46],114:[0,.43056,.10764,0,.42166],115:[0,.43056,.08208,0,.40889],116:[0,.61508,.09486,0,.33222],117:[0,.43056,.07671,0,.53666],118:[0,.43056,.10764,0,.46],119:[0,.43056,.10764,0,.66444],120:[0,.43056,.12042,0,.46389],121:[.19444,.43056,.08847,0,.48555],122:[0,.43056,.12292,0,.40889],126:[.35,.31786,.11585,0,.51111],160:[0,0,0,0,.25],168:[0,.66786,.10474,0,.51111],176:[0,.69444,0,0,.83129],184:[.17014,0,0,0,.46],198:[0,.68333,.12028,0,.88277],216:[.04861,.73194,.09403,0,.76666],223:[.19444,.69444,.10514,0,.53666],230:[0,.43056,.07514,0,.71555],248:[.09722,.52778,.09194,0,.51111],338:[0,.68333,.12028,0,.98499],339:[0,.43056,.07514,0,.71555],710:[0,.69444,.06646,0,.51111],711:[0,.62847,.08295,0,.51111],713:[0,.56167,.10333,0,.51111],714:[0,.69444,.09694,0,.51111],715:[0,.69444,0,0,.51111],728:[0,.69444,.10806,0,.51111],729:[0,.66786,.11752,0,.30667],730:[0,.69444,0,0,.83129],732:[0,.66786,.11585,0,.51111],733:[0,.69444,.1225,0,.51111],915:[0,.68333,.13305,0,.62722],916:[0,.68333,0,0,.81777],920:[0,.68333,.09403,0,.76666],923:[0,.68333,0,0,.69222],926:[0,.68333,.15294,0,.66444],928:[0,.68333,.16389,0,.74333],931:[0,.68333,.12028,0,.71555],933:[0,.68333,.11111,0,.76666],934:[0,.68333,.05986,0,.71555],936:[0,.68333,.11111,0,.76666],937:[0,.68333,.10257,0,.71555],8211:[0,.43056,.09208,0,.51111],8212:[0,.43056,.09208,0,1.02222],8216:[0,.69444,.12417,0,.30667],8217:[0,.69444,.12417,0,.30667],8220:[0,.69444,.1685,0,.51444],8221:[0,.69444,.06961,0,.51444],8463:[0,.68889,0,0,.54028]},"Main-Regular":{32:[0,0,0,0,.25],33:[0,.69444,0,0,.27778],34:[0,.69444,0,0,.5],35:[.19444,.69444,0,0,.83334],36:[.05556,.75,0,0,.5],37:[.05556,.75,0,0,.83334],38:[0,.69444,0,0,.77778],39:[0,.69444,0,0,.27778],40:[.25,.75,0,0,.38889],41:[.25,.75,0,0,.38889],42:[0,.75,0,0,.5],43:[.08333,.58333,0,0,.77778],44:[.19444,.10556,0,0,.27778],45:[0,.43056,0,0,.33333],46:[0,.10556,0,0,.27778],47:[.25,.75,0,0,.5],48:[0,.64444,0,0,.5],49:[0,.64444,0,0,.5],50:[0,.64444,0,0,.5],51:[0,.64444,0,0,.5],52:[0,.64444,0,0,.5],53:[0,.64444,0,0,.5],54:[0,.64444,0,0,.5],55:[0,.64444,0,0,.5],56:[0,.64444,0,0,.5],57:[0,.64444,0,0,.5],58:[0,.43056,0,0,.27778],59:[.19444,.43056,0,0,.27778],60:[.0391,.5391,0,0,.77778],61:[-.13313,.36687,0,0,.77778],62:[.0391,.5391,0,0,.77778],63:[0,.69444,0,0,.47222],64:[0,.69444,0,0,.77778],65:[0,.68333,0,0,.75],66:[0,.68333,0,0,.70834],67:[0,.68333,0,0,.72222],68:[0,.68333,0,0,.76389],69:[0,.68333,0,0,.68056],70:[0,.68333,0,0,.65278],71:[0,.68333,0,0,.78472],72:[0,.68333,0,0,.75],73:[0,.68333,0,0,.36111],74:[0,.68333,0,0,.51389],75:[0,.68333,0,0,.77778],76:[0,.68333,0,0,.625],77:[0,.68333,0,0,.91667],78:[0,.68333,0,0,.75],79:[0,.68333,0,0,.77778],80:[0,.68333,0,0,.68056],81:[.19444,.68333,0,0,.77778],82:[0,.68333,0,0,.73611],83:[0,.68333,0,0,.55556],84:[0,.68333,0,0,.72222],85:[0,.68333,0,0,.75],86:[0,.68333,.01389,0,.75],87:[0,.68333,.01389,0,1.02778],88:[0,.68333,0,0,.75],89:[0,.68333,.025,0,.75],90:[0,.68333,0,0,.61111],91:[.25,.75,0,0,.27778],92:[.25,.75,0,0,.5],93:[.25,.75,0,0,.27778],94:[0,.69444,0,0,.5],95:[.31,.12056,.02778,0,.5],97:[0,.43056,0,0,.5],98:[0,.69444,0,0,.55556],99:[0,.43056,0,0,.44445],100:[0,.69444,0,0,.55556],101:[0,.43056,0,0,.44445],102:[0,.69444,.07778,0,.30556],103:[.19444,.43056,.01389,0,.5],104:[0,.69444,0,0,.55556],105:[0,.66786,0,0,.27778],106:[.19444,.66786,0,0,.30556],107:[0,.69444,0,0,.52778],108:[0,.69444,0,0,.27778],109:[0,.43056,0,0,.83334],110:[0,.43056,0,0,.55556],111:[0,.43056,0,0,.5],112:[.19444,.43056,0,0,.55556],113:[.19444,.43056,0,0,.52778],114:[0,.43056,0,0,.39167],115:[0,.43056,0,0,.39445],116:[0,.61508,0,0,.38889],117:[0,.43056,0,0,.55556],118:[0,.43056,.01389,0,.52778],119:[0,.43056,.01389,0,.72222],120:[0,.43056,0,0,.52778],121:[.19444,.43056,.01389,0,.52778],122:[0,.43056,0,0,.44445],123:[.25,.75,0,0,.5],124:[.25,.75,0,0,.27778],125:[.25,.75,0,0,.5],126:[.35,.31786,0,0,.5],160:[0,0,0,0,.25],163:[0,.69444,0,0,.76909],167:[.19444,.69444,0,0,.44445],168:[0,.66786,0,0,.5],172:[0,.43056,0,0,.66667],176:[0,.69444,0,0,.75],177:[.08333,.58333,0,0,.77778],182:[.19444,.69444,0,0,.61111],184:[.17014,0,0,0,.44445],198:[0,.68333,0,0,.90278],215:[.08333,.58333,0,0,.77778],216:[.04861,.73194,0,0,.77778],223:[0,.69444,0,0,.5],230:[0,.43056,0,0,.72222],247:[.08333,.58333,0,0,.77778],248:[.09722,.52778,0,0,.5],305:[0,.43056,0,0,.27778],338:[0,.68333,0,0,1.01389],339:[0,.43056,0,0,.77778],567:[.19444,.43056,0,0,.30556],710:[0,.69444,0,0,.5],711:[0,.62847,0,0,.5],713:[0,.56778,0,0,.5],714:[0,.69444,0,0,.5],715:[0,.69444,0,0,.5],728:[0,.69444,0,0,.5],729:[0,.66786,0,0,.27778],730:[0,.69444,0,0,.75],732:[0,.66786,0,0,.5],733:[0,.69444,0,0,.5],915:[0,.68333,0,0,.625],916:[0,.68333,0,0,.83334],920:[0,.68333,0,0,.77778],923:[0,.68333,0,0,.69445],926:[0,.68333,0,0,.66667],928:[0,.68333,0,0,.75],931:[0,.68333,0,0,.72222],933:[0,.68333,0,0,.77778],934:[0,.68333,0,0,.72222],936:[0,.68333,0,0,.77778],937:[0,.68333,0,0,.72222],8211:[0,.43056,.02778,0,.5],8212:[0,.43056,.02778,0,1],8216:[0,.69444,0,0,.27778],8217:[0,.69444,0,0,.27778],8220:[0,.69444,0,0,.5],8221:[0,.69444,0,0,.5],8224:[.19444,.69444,0,0,.44445],8225:[.19444,.69444,0,0,.44445],8230:[0,.123,0,0,1.172],8242:[0,.55556,0,0,.275],8407:[0,.71444,.15382,0,.5],8463:[0,.68889,0,0,.54028],8465:[0,.69444,0,0,.72222],8467:[0,.69444,0,.11111,.41667],8472:[.19444,.43056,0,.11111,.63646],8476:[0,.69444,0,0,.72222],8501:[0,.69444,0,0,.61111],8592:[-.13313,.36687,0,0,1],8593:[.19444,.69444,0,0,.5],8594:[-.13313,.36687,0,0,1],8595:[.19444,.69444,0,0,.5],8596:[-.13313,.36687,0,0,1],8597:[.25,.75,0,0,.5],8598:[.19444,.69444,0,0,1],8599:[.19444,.69444,0,0,1],8600:[.19444,.69444,0,0,1],8601:[.19444,.69444,0,0,1],8614:[.011,.511,0,0,1],8617:[.011,.511,0,0,1.126],8618:[.011,.511,0,0,1.126],8636:[-.13313,.36687,0,0,1],8637:[-.13313,.36687,0,0,1],8640:[-.13313,.36687,0,0,1],8641:[-.13313,.36687,0,0,1],8652:[.011,.671,0,0,1],8656:[-.13313,.36687,0,0,1],8657:[.19444,.69444,0,0,.61111],8658:[-.13313,.36687,0,0,1],8659:[.19444,.69444,0,0,.61111],8660:[-.13313,.36687,0,0,1],8661:[.25,.75,0,0,.61111],8704:[0,.69444,0,0,.55556],8706:[0,.69444,.05556,.08334,.5309],8707:[0,.69444,0,0,.55556],8709:[.05556,.75,0,0,.5],8711:[0,.68333,0,0,.83334],8712:[.0391,.5391,0,0,.66667],8715:[.0391,.5391,0,0,.66667],8722:[.08333,.58333,0,0,.77778],8723:[.08333,.58333,0,0,.77778],8725:[.25,.75,0,0,.5],8726:[.25,.75,0,0,.5],8727:[-.03472,.46528,0,0,.5],8728:[-.05555,.44445,0,0,.5],8729:[-.05555,.44445,0,0,.5],8730:[.2,.8,0,0,.83334],8733:[0,.43056,0,0,.77778],8734:[0,.43056,0,0,1],8736:[0,.69224,0,0,.72222],8739:[.25,.75,0,0,.27778],8741:[.25,.75,0,0,.5],8743:[0,.55556,0,0,.66667],8744:[0,.55556,0,0,.66667],8745:[0,.55556,0,0,.66667],8746:[0,.55556,0,0,.66667],8747:[.19444,.69444,.11111,0,.41667],8764:[-.13313,.36687,0,0,.77778],8768:[.19444,.69444,0,0,.27778],8771:[-.03625,.46375,0,0,.77778],8773:[-.022,.589,0,0,.778],8776:[-.01688,.48312,0,0,.77778],8781:[-.03625,.46375,0,0,.77778],8784:[-.133,.673,0,0,.778],8801:[-.03625,.46375,0,0,.77778],8804:[.13597,.63597,0,0,.77778],8805:[.13597,.63597,0,0,.77778],8810:[.0391,.5391,0,0,1],8811:[.0391,.5391,0,0,1],8826:[.0391,.5391,0,0,.77778],8827:[.0391,.5391,0,0,.77778],8834:[.0391,.5391,0,0,.77778],8835:[.0391,.5391,0,0,.77778],8838:[.13597,.63597,0,0,.77778],8839:[.13597,.63597,0,0,.77778],8846:[0,.55556,0,0,.66667],8849:[.13597,.63597,0,0,.77778],8850:[.13597,.63597,0,0,.77778],8851:[0,.55556,0,0,.66667],8852:[0,.55556,0,0,.66667],8853:[.08333,.58333,0,0,.77778],8854:[.08333,.58333,0,0,.77778],8855:[.08333,.58333,0,0,.77778],8856:[.08333,.58333,0,0,.77778],8857:[.08333,.58333,0,0,.77778],8866:[0,.69444,0,0,.61111],8867:[0,.69444,0,0,.61111],8868:[0,.69444,0,0,.77778],8869:[0,.69444,0,0,.77778],8872:[.249,.75,0,0,.867],8900:[-.05555,.44445,0,0,.5],8901:[-.05555,.44445,0,0,.27778],8902:[-.03472,.46528,0,0,.5],8904:[.005,.505,0,0,.9],8942:[.03,.903,0,0,.278],8943:[-.19,.313,0,0,1.172],8945:[-.1,.823,0,0,1.282],8968:[.25,.75,0,0,.44445],8969:[.25,.75,0,0,.44445],8970:[.25,.75,0,0,.44445],8971:[.25,.75,0,0,.44445],8994:[-.14236,.35764,0,0,1],8995:[-.14236,.35764,0,0,1],9136:[.244,.744,0,0,.412],9137:[.244,.745,0,0,.412],9651:[.19444,.69444,0,0,.88889],9657:[-.03472,.46528,0,0,.5],9661:[.19444,.69444,0,0,.88889],9667:[-.03472,.46528,0,0,.5],9711:[.19444,.69444,0,0,1],9824:[.12963,.69444,0,0,.77778],9825:[.12963,.69444,0,0,.77778],9826:[.12963,.69444,0,0,.77778],9827:[.12963,.69444,0,0,.77778],9837:[0,.75,0,0,.38889],9838:[.19444,.69444,0,0,.38889],9839:[.19444,.69444,0,0,.38889],10216:[.25,.75,0,0,.38889],10217:[.25,.75,0,0,.38889],10222:[.244,.744,0,0,.412],10223:[.244,.745,0,0,.412],10229:[.011,.511,0,0,1.609],10230:[.011,.511,0,0,1.638],10231:[.011,.511,0,0,1.859],10232:[.024,.525,0,0,1.609],10233:[.024,.525,0,0,1.638],10234:[.024,.525,0,0,1.858],10236:[.011,.511,0,0,1.638],10815:[0,.68333,0,0,.75],10927:[.13597,.63597,0,0,.77778],10928:[.13597,.63597,0,0,.77778],57376:[.19444,.69444,0,0,0]},"Math-BoldItalic":{32:[0,0,0,0,.25],48:[0,.44444,0,0,.575],49:[0,.44444,0,0,.575],50:[0,.44444,0,0,.575],51:[.19444,.44444,0,0,.575],52:[.19444,.44444,0,0,.575],53:[.19444,.44444,0,0,.575],54:[0,.64444,0,0,.575],55:[.19444,.44444,0,0,.575],56:[0,.64444,0,0,.575],57:[.19444,.44444,0,0,.575],65:[0,.68611,0,0,.86944],66:[0,.68611,.04835,0,.8664],67:[0,.68611,.06979,0,.81694],68:[0,.68611,.03194,0,.93812],69:[0,.68611,.05451,0,.81007],70:[0,.68611,.15972,0,.68889],71:[0,.68611,0,0,.88673],72:[0,.68611,.08229,0,.98229],73:[0,.68611,.07778,0,.51111],74:[0,.68611,.10069,0,.63125],75:[0,.68611,.06979,0,.97118],76:[0,.68611,0,0,.75555],77:[0,.68611,.11424,0,1.14201],78:[0,.68611,.11424,0,.95034],79:[0,.68611,.03194,0,.83666],80:[0,.68611,.15972,0,.72309],81:[.19444,.68611,0,0,.86861],82:[0,.68611,.00421,0,.87235],83:[0,.68611,.05382,0,.69271],84:[0,.68611,.15972,0,.63663],85:[0,.68611,.11424,0,.80027],86:[0,.68611,.25555,0,.67778],87:[0,.68611,.15972,0,1.09305],88:[0,.68611,.07778,0,.94722],89:[0,.68611,.25555,0,.67458],90:[0,.68611,.06979,0,.77257],97:[0,.44444,0,0,.63287],98:[0,.69444,0,0,.52083],99:[0,.44444,0,0,.51342],100:[0,.69444,0,0,.60972],101:[0,.44444,0,0,.55361],102:[.19444,.69444,.11042,0,.56806],103:[.19444,.44444,.03704,0,.5449],104:[0,.69444,0,0,.66759],105:[0,.69326,0,0,.4048],106:[.19444,.69326,.0622,0,.47083],107:[0,.69444,.01852,0,.6037],108:[0,.69444,.0088,0,.34815],109:[0,.44444,0,0,1.0324],110:[0,.44444,0,0,.71296],111:[0,.44444,0,0,.58472],112:[.19444,.44444,0,0,.60092],113:[.19444,.44444,.03704,0,.54213],114:[0,.44444,.03194,0,.5287],115:[0,.44444,0,0,.53125],116:[0,.63492,0,0,.41528],117:[0,.44444,0,0,.68102],118:[0,.44444,.03704,0,.56666],119:[0,.44444,.02778,0,.83148],120:[0,.44444,0,0,.65903],121:[.19444,.44444,.03704,0,.59028],122:[0,.44444,.04213,0,.55509],160:[0,0,0,0,.25],915:[0,.68611,.15972,0,.65694],916:[0,.68611,0,0,.95833],920:[0,.68611,.03194,0,.86722],923:[0,.68611,0,0,.80555],926:[0,.68611,.07458,0,.84125],928:[0,.68611,.08229,0,.98229],931:[0,.68611,.05451,0,.88507],933:[0,.68611,.15972,0,.67083],934:[0,.68611,0,0,.76666],936:[0,.68611,.11653,0,.71402],937:[0,.68611,.04835,0,.8789],945:[0,.44444,0,0,.76064],946:[.19444,.69444,.03403,0,.65972],947:[.19444,.44444,.06389,0,.59003],948:[0,.69444,.03819,0,.52222],949:[0,.44444,0,0,.52882],950:[.19444,.69444,.06215,0,.50833],951:[.19444,.44444,.03704,0,.6],952:[0,.69444,.03194,0,.5618],953:[0,.44444,0,0,.41204],954:[0,.44444,0,0,.66759],955:[0,.69444,0,0,.67083],956:[.19444,.44444,0,0,.70787],957:[0,.44444,.06898,0,.57685],958:[.19444,.69444,.03021,0,.50833],959:[0,.44444,0,0,.58472],960:[0,.44444,.03704,0,.68241],961:[.19444,.44444,0,0,.6118],962:[.09722,.44444,.07917,0,.42361],963:[0,.44444,.03704,0,.68588],964:[0,.44444,.13472,0,.52083],965:[0,.44444,.03704,0,.63055],966:[.19444,.44444,0,0,.74722],967:[.19444,.44444,0,0,.71805],968:[.19444,.69444,.03704,0,.75833],969:[0,.44444,.03704,0,.71782],977:[0,.69444,0,0,.69155],981:[.19444,.69444,0,0,.7125],982:[0,.44444,.03194,0,.975],1009:[.19444,.44444,0,0,.6118],1013:[0,.44444,0,0,.48333],57649:[0,.44444,0,0,.39352],57911:[.19444,.44444,0,0,.43889]},"Math-Italic":{32:[0,0,0,0,.25],48:[0,.43056,0,0,.5],49:[0,.43056,0,0,.5],50:[0,.43056,0,0,.5],51:[.19444,.43056,0,0,.5],52:[.19444,.43056,0,0,.5],53:[.19444,.43056,0,0,.5],54:[0,.64444,0,0,.5],55:[.19444,.43056,0,0,.5],56:[0,.64444,0,0,.5],57:[.19444,.43056,0,0,.5],65:[0,.68333,0,.13889,.75],66:[0,.68333,.05017,.08334,.75851],67:[0,.68333,.07153,.08334,.71472],68:[0,.68333,.02778,.05556,.82792],69:[0,.68333,.05764,.08334,.7382],70:[0,.68333,.13889,.08334,.64306],71:[0,.68333,0,.08334,.78625],72:[0,.68333,.08125,.05556,.83125],73:[0,.68333,.07847,.11111,.43958],74:[0,.68333,.09618,.16667,.55451],75:[0,.68333,.07153,.05556,.84931],76:[0,.68333,0,.02778,.68056],77:[0,.68333,.10903,.08334,.97014],78:[0,.68333,.10903,.08334,.80347],79:[0,.68333,.02778,.08334,.76278],80:[0,.68333,.13889,.08334,.64201],81:[.19444,.68333,0,.08334,.79056],82:[0,.68333,.00773,.08334,.75929],83:[0,.68333,.05764,.08334,.6132],84:[0,.68333,.13889,.08334,.58438],85:[0,.68333,.10903,.02778,.68278],86:[0,.68333,.22222,0,.58333],87:[0,.68333,.13889,0,.94445],88:[0,.68333,.07847,.08334,.82847],89:[0,.68333,.22222,0,.58056],90:[0,.68333,.07153,.08334,.68264],97:[0,.43056,0,0,.52859],98:[0,.69444,0,0,.42917],99:[0,.43056,0,.05556,.43276],100:[0,.69444,0,.16667,.52049],101:[0,.43056,0,.05556,.46563],102:[.19444,.69444,.10764,.16667,.48959],103:[.19444,.43056,.03588,.02778,.47697],104:[0,.69444,0,0,.57616],105:[0,.65952,0,0,.34451],106:[.19444,.65952,.05724,0,.41181],107:[0,.69444,.03148,0,.5206],108:[0,.69444,.01968,.08334,.29838],109:[0,.43056,0,0,.87801],110:[0,.43056,0,0,.60023],111:[0,.43056,0,.05556,.48472],112:[.19444,.43056,0,.08334,.50313],113:[.19444,.43056,.03588,.08334,.44641],114:[0,.43056,.02778,.05556,.45116],115:[0,.43056,0,.05556,.46875],116:[0,.61508,0,.08334,.36111],117:[0,.43056,0,.02778,.57246],118:[0,.43056,.03588,.02778,.48472],119:[0,.43056,.02691,.08334,.71592],120:[0,.43056,0,.02778,.57153],121:[.19444,.43056,.03588,.05556,.49028],122:[0,.43056,.04398,.05556,.46505],160:[0,0,0,0,.25],915:[0,.68333,.13889,.08334,.61528],916:[0,.68333,0,.16667,.83334],920:[0,.68333,.02778,.08334,.76278],923:[0,.68333,0,.16667,.69445],926:[0,.68333,.07569,.08334,.74236],928:[0,.68333,.08125,.05556,.83125],931:[0,.68333,.05764,.08334,.77986],933:[0,.68333,.13889,.05556,.58333],934:[0,.68333,0,.08334,.66667],936:[0,.68333,.11,.05556,.61222],937:[0,.68333,.05017,.08334,.7724],945:[0,.43056,.0037,.02778,.6397],946:[.19444,.69444,.05278,.08334,.56563],947:[.19444,.43056,.05556,0,.51773],948:[0,.69444,.03785,.05556,.44444],949:[0,.43056,0,.08334,.46632],950:[.19444,.69444,.07378,.08334,.4375],951:[.19444,.43056,.03588,.05556,.49653],952:[0,.69444,.02778,.08334,.46944],953:[0,.43056,0,.05556,.35394],954:[0,.43056,0,0,.57616],955:[0,.69444,0,0,.58334],956:[.19444,.43056,0,.02778,.60255],957:[0,.43056,.06366,.02778,.49398],958:[.19444,.69444,.04601,.11111,.4375],959:[0,.43056,0,.05556,.48472],960:[0,.43056,.03588,0,.57003],961:[.19444,.43056,0,.08334,.51702],962:[.09722,.43056,.07986,.08334,.36285],963:[0,.43056,.03588,0,.57141],964:[0,.43056,.1132,.02778,.43715],965:[0,.43056,.03588,.02778,.54028],966:[.19444,.43056,0,.08334,.65417],967:[.19444,.43056,0,.05556,.62569],968:[.19444,.69444,.03588,.11111,.65139],969:[0,.43056,.03588,0,.62245],977:[0,.69444,0,.08334,.59144],981:[.19444,.69444,0,.08334,.59583],982:[0,.43056,.02778,0,.82813],1009:[.19444,.43056,0,.08334,.51702],1013:[0,.43056,0,.05556,.4059],57649:[0,.43056,0,.02778,.32246],57911:[.19444,.43056,0,.08334,.38403]},"SansSerif-Bold":{32:[0,0,0,0,.25],33:[0,.69444,0,0,.36667],34:[0,.69444,0,0,.55834],35:[.19444,.69444,0,0,.91667],36:[.05556,.75,0,0,.55],37:[.05556,.75,0,0,1.02912],38:[0,.69444,0,0,.83056],39:[0,.69444,0,0,.30556],40:[.25,.75,0,0,.42778],41:[.25,.75,0,0,.42778],42:[0,.75,0,0,.55],43:[.11667,.61667,0,0,.85556],44:[.10556,.13056,0,0,.30556],45:[0,.45833,0,0,.36667],46:[0,.13056,0,0,.30556],47:[.25,.75,0,0,.55],48:[0,.69444,0,0,.55],49:[0,.69444,0,0,.55],50:[0,.69444,0,0,.55],51:[0,.69444,0,0,.55],52:[0,.69444,0,0,.55],53:[0,.69444,0,0,.55],54:[0,.69444,0,0,.55],55:[0,.69444,0,0,.55],56:[0,.69444,0,0,.55],57:[0,.69444,0,0,.55],58:[0,.45833,0,0,.30556],59:[.10556,.45833,0,0,.30556],61:[-.09375,.40625,0,0,.85556],63:[0,.69444,0,0,.51945],64:[0,.69444,0,0,.73334],65:[0,.69444,0,0,.73334],66:[0,.69444,0,0,.73334],67:[0,.69444,0,0,.70278],68:[0,.69444,0,0,.79445],69:[0,.69444,0,0,.64167],70:[0,.69444,0,0,.61111],71:[0,.69444,0,0,.73334],72:[0,.69444,0,0,.79445],73:[0,.69444,0,0,.33056],74:[0,.69444,0,0,.51945],75:[0,.69444,0,0,.76389],76:[0,.69444,0,0,.58056],77:[0,.69444,0,0,.97778],78:[0,.69444,0,0,.79445],79:[0,.69444,0,0,.79445],80:[0,.69444,0,0,.70278],81:[.10556,.69444,0,0,.79445],82:[0,.69444,0,0,.70278],83:[0,.69444,0,0,.61111],84:[0,.69444,0,0,.73334],85:[0,.69444,0,0,.76389],86:[0,.69444,.01528,0,.73334],87:[0,.69444,.01528,0,1.03889],88:[0,.69444,0,0,.73334],89:[0,.69444,.0275,0,.73334],90:[0,.69444,0,0,.67223],91:[.25,.75,0,0,.34306],93:[.25,.75,0,0,.34306],94:[0,.69444,0,0,.55],95:[.35,.10833,.03056,0,.55],97:[0,.45833,0,0,.525],98:[0,.69444,0,0,.56111],99:[0,.45833,0,0,.48889],100:[0,.69444,0,0,.56111],101:[0,.45833,0,0,.51111],102:[0,.69444,.07639,0,.33611],103:[.19444,.45833,.01528,0,.55],104:[0,.69444,0,0,.56111],105:[0,.69444,0,0,.25556],106:[.19444,.69444,0,0,.28611],107:[0,.69444,0,0,.53056],108:[0,.69444,0,0,.25556],109:[0,.45833,0,0,.86667],110:[0,.45833,0,0,.56111],111:[0,.45833,0,0,.55],112:[.19444,.45833,0,0,.56111],113:[.19444,.45833,0,0,.56111],114:[0,.45833,.01528,0,.37222],115:[0,.45833,0,0,.42167],116:[0,.58929,0,0,.40417],117:[0,.45833,0,0,.56111],118:[0,.45833,.01528,0,.5],119:[0,.45833,.01528,0,.74445],120:[0,.45833,0,0,.5],121:[.19444,.45833,.01528,0,.5],122:[0,.45833,0,0,.47639],126:[.35,.34444,0,0,.55],160:[0,0,0,0,.25],168:[0,.69444,0,0,.55],176:[0,.69444,0,0,.73334],180:[0,.69444,0,0,.55],184:[.17014,0,0,0,.48889],305:[0,.45833,0,0,.25556],567:[.19444,.45833,0,0,.28611],710:[0,.69444,0,0,.55],711:[0,.63542,0,0,.55],713:[0,.63778,0,0,.55],728:[0,.69444,0,0,.55],729:[0,.69444,0,0,.30556],730:[0,.69444,0,0,.73334],732:[0,.69444,0,0,.55],733:[0,.69444,0,0,.55],915:[0,.69444,0,0,.58056],916:[0,.69444,0,0,.91667],920:[0,.69444,0,0,.85556],923:[0,.69444,0,0,.67223],926:[0,.69444,0,0,.73334],928:[0,.69444,0,0,.79445],931:[0,.69444,0,0,.79445],933:[0,.69444,0,0,.85556],934:[0,.69444,0,0,.79445],936:[0,.69444,0,0,.85556],937:[0,.69444,0,0,.79445],8211:[0,.45833,.03056,0,.55],8212:[0,.45833,.03056,0,1.10001],8216:[0,.69444,0,0,.30556],8217:[0,.69444,0,0,.30556],8220:[0,.69444,0,0,.55834],8221:[0,.69444,0,0,.55834]},"SansSerif-Italic":{32:[0,0,0,0,.25],33:[0,.69444,.05733,0,.31945],34:[0,.69444,.00316,0,.5],35:[.19444,.69444,.05087,0,.83334],36:[.05556,.75,.11156,0,.5],37:[.05556,.75,.03126,0,.83334],38:[0,.69444,.03058,0,.75834],39:[0,.69444,.07816,0,.27778],40:[.25,.75,.13164,0,.38889],41:[.25,.75,.02536,0,.38889],42:[0,.75,.11775,0,.5],43:[.08333,.58333,.02536,0,.77778],44:[.125,.08333,0,0,.27778],45:[0,.44444,.01946,0,.33333],46:[0,.08333,0,0,.27778],47:[.25,.75,.13164,0,.5],48:[0,.65556,.11156,0,.5],49:[0,.65556,.11156,0,.5],50:[0,.65556,.11156,0,.5],51:[0,.65556,.11156,0,.5],52:[0,.65556,.11156,0,.5],53:[0,.65556,.11156,0,.5],54:[0,.65556,.11156,0,.5],55:[0,.65556,.11156,0,.5],56:[0,.65556,.11156,0,.5],57:[0,.65556,.11156,0,.5],58:[0,.44444,.02502,0,.27778],59:[.125,.44444,.02502,0,.27778],61:[-.13,.37,.05087,0,.77778],63:[0,.69444,.11809,0,.47222],64:[0,.69444,.07555,0,.66667],65:[0,.69444,0,0,.66667],66:[0,.69444,.08293,0,.66667],67:[0,.69444,.11983,0,.63889],68:[0,.69444,.07555,0,.72223],69:[0,.69444,.11983,0,.59722],70:[0,.69444,.13372,0,.56945],71:[0,.69444,.11983,0,.66667],72:[0,.69444,.08094,0,.70834],73:[0,.69444,.13372,0,.27778],74:[0,.69444,.08094,0,.47222],75:[0,.69444,.11983,0,.69445],76:[0,.69444,0,0,.54167],77:[0,.69444,.08094,0,.875],78:[0,.69444,.08094,0,.70834],79:[0,.69444,.07555,0,.73611],80:[0,.69444,.08293,0,.63889],81:[.125,.69444,.07555,0,.73611],82:[0,.69444,.08293,0,.64584],83:[0,.69444,.09205,0,.55556],84:[0,.69444,.13372,0,.68056],85:[0,.69444,.08094,0,.6875],86:[0,.69444,.1615,0,.66667],87:[0,.69444,.1615,0,.94445],88:[0,.69444,.13372,0,.66667],89:[0,.69444,.17261,0,.66667],90:[0,.69444,.11983,0,.61111],91:[.25,.75,.15942,0,.28889],93:[.25,.75,.08719,0,.28889],94:[0,.69444,.0799,0,.5],95:[.35,.09444,.08616,0,.5],97:[0,.44444,.00981,0,.48056],98:[0,.69444,.03057,0,.51667],99:[0,.44444,.08336,0,.44445],100:[0,.69444,.09483,0,.51667],101:[0,.44444,.06778,0,.44445],102:[0,.69444,.21705,0,.30556],103:[.19444,.44444,.10836,0,.5],104:[0,.69444,.01778,0,.51667],105:[0,.67937,.09718,0,.23889],106:[.19444,.67937,.09162,0,.26667],107:[0,.69444,.08336,0,.48889],108:[0,.69444,.09483,0,.23889],109:[0,.44444,.01778,0,.79445],110:[0,.44444,.01778,0,.51667],111:[0,.44444,.06613,0,.5],112:[.19444,.44444,.0389,0,.51667],113:[.19444,.44444,.04169,0,.51667],114:[0,.44444,.10836,0,.34167],115:[0,.44444,.0778,0,.38333],116:[0,.57143,.07225,0,.36111],117:[0,.44444,.04169,0,.51667],118:[0,.44444,.10836,0,.46111],119:[0,.44444,.10836,0,.68334],120:[0,.44444,.09169,0,.46111],121:[.19444,.44444,.10836,0,.46111],122:[0,.44444,.08752,0,.43472],126:[.35,.32659,.08826,0,.5],160:[0,0,0,0,.25],168:[0,.67937,.06385,0,.5],176:[0,.69444,0,0,.73752],184:[.17014,0,0,0,.44445],305:[0,.44444,.04169,0,.23889],567:[.19444,.44444,.04169,0,.26667],710:[0,.69444,.0799,0,.5],711:[0,.63194,.08432,0,.5],713:[0,.60889,.08776,0,.5],714:[0,.69444,.09205,0,.5],715:[0,.69444,0,0,.5],728:[0,.69444,.09483,0,.5],729:[0,.67937,.07774,0,.27778],730:[0,.69444,0,0,.73752],732:[0,.67659,.08826,0,.5],733:[0,.69444,.09205,0,.5],915:[0,.69444,.13372,0,.54167],916:[0,.69444,0,0,.83334],920:[0,.69444,.07555,0,.77778],923:[0,.69444,0,0,.61111],926:[0,.69444,.12816,0,.66667],928:[0,.69444,.08094,0,.70834],931:[0,.69444,.11983,0,.72222],933:[0,.69444,.09031,0,.77778],934:[0,.69444,.04603,0,.72222],936:[0,.69444,.09031,0,.77778],937:[0,.69444,.08293,0,.72222],8211:[0,.44444,.08616,0,.5],8212:[0,.44444,.08616,0,1],8216:[0,.69444,.07816,0,.27778],8217:[0,.69444,.07816,0,.27778],8220:[0,.69444,.14205,0,.5],8221:[0,.69444,.00316,0,.5]},"SansSerif-Regular":{32:[0,0,0,0,.25],33:[0,.69444,0,0,.31945],34:[0,.69444,0,0,.5],35:[.19444,.69444,0,0,.83334],36:[.05556,.75,0,0,.5],37:[.05556,.75,0,0,.83334],38:[0,.69444,0,0,.75834],39:[0,.69444,0,0,.27778],40:[.25,.75,0,0,.38889],41:[.25,.75,0,0,.38889],42:[0,.75,0,0,.5],43:[.08333,.58333,0,0,.77778],44:[.125,.08333,0,0,.27778],45:[0,.44444,0,0,.33333],46:[0,.08333,0,0,.27778],47:[.25,.75,0,0,.5],48:[0,.65556,0,0,.5],49:[0,.65556,0,0,.5],50:[0,.65556,0,0,.5],51:[0,.65556,0,0,.5],52:[0,.65556,0,0,.5],53:[0,.65556,0,0,.5],54:[0,.65556,0,0,.5],55:[0,.65556,0,0,.5],56:[0,.65556,0,0,.5],57:[0,.65556,0,0,.5],58:[0,.44444,0,0,.27778],59:[.125,.44444,0,0,.27778],61:[-.13,.37,0,0,.77778],63:[0,.69444,0,0,.47222],64:[0,.69444,0,0,.66667],65:[0,.69444,0,0,.66667],66:[0,.69444,0,0,.66667],67:[0,.69444,0,0,.63889],68:[0,.69444,0,0,.72223],69:[0,.69444,0,0,.59722],70:[0,.69444,0,0,.56945],71:[0,.69444,0,0,.66667],72:[0,.69444,0,0,.70834],73:[0,.69444,0,0,.27778],74:[0,.69444,0,0,.47222],75:[0,.69444,0,0,.69445],76:[0,.69444,0,0,.54167],77:[0,.69444,0,0,.875],78:[0,.69444,0,0,.70834],79:[0,.69444,0,0,.73611],80:[0,.69444,0,0,.63889],81:[.125,.69444,0,0,.73611],82:[0,.69444,0,0,.64584],83:[0,.69444,0,0,.55556],84:[0,.69444,0,0,.68056],85:[0,.69444,0,0,.6875],86:[0,.69444,.01389,0,.66667],87:[0,.69444,.01389,0,.94445],88:[0,.69444,0,0,.66667],89:[0,.69444,.025,0,.66667],90:[0,.69444,0,0,.61111],91:[.25,.75,0,0,.28889],93:[.25,.75,0,0,.28889],94:[0,.69444,0,0,.5],95:[.35,.09444,.02778,0,.5],97:[0,.44444,0,0,.48056],98:[0,.69444,0,0,.51667],99:[0,.44444,0,0,.44445],100:[0,.69444,0,0,.51667],101:[0,.44444,0,0,.44445],102:[0,.69444,.06944,0,.30556],103:[.19444,.44444,.01389,0,.5],104:[0,.69444,0,0,.51667],105:[0,.67937,0,0,.23889],106:[.19444,.67937,0,0,.26667],107:[0,.69444,0,0,.48889],108:[0,.69444,0,0,.23889],109:[0,.44444,0,0,.79445],110:[0,.44444,0,0,.51667],111:[0,.44444,0,0,.5],112:[.19444,.44444,0,0,.51667],113:[.19444,.44444,0,0,.51667],114:[0,.44444,.01389,0,.34167],115:[0,.44444,0,0,.38333],116:[0,.57143,0,0,.36111],117:[0,.44444,0,0,.51667],118:[0,.44444,.01389,0,.46111],119:[0,.44444,.01389,0,.68334],120:[0,.44444,0,0,.46111],121:[.19444,.44444,.01389,0,.46111],122:[0,.44444,0,0,.43472],126:[.35,.32659,0,0,.5],160:[0,0,0,0,.25],168:[0,.67937,0,0,.5],176:[0,.69444,0,0,.66667],184:[.17014,0,0,0,.44445],305:[0,.44444,0,0,.23889],567:[.19444,.44444,0,0,.26667],710:[0,.69444,0,0,.5],711:[0,.63194,0,0,.5],713:[0,.60889,0,0,.5],714:[0,.69444,0,0,.5],715:[0,.69444,0,0,.5],728:[0,.69444,0,0,.5],729:[0,.67937,0,0,.27778],730:[0,.69444,0,0,.66667],732:[0,.67659,0,0,.5],733:[0,.69444,0,0,.5],915:[0,.69444,0,0,.54167],916:[0,.69444,0,0,.83334],920:[0,.69444,0,0,.77778],923:[0,.69444,0,0,.61111],926:[0,.69444,0,0,.66667],928:[0,.69444,0,0,.70834],931:[0,.69444,0,0,.72222],933:[0,.69444,0,0,.77778],934:[0,.69444,0,0,.72222],936:[0,.69444,0,0,.77778],937:[0,.69444,0,0,.72222],8211:[0,.44444,.02778,0,.5],8212:[0,.44444,.02778,0,1],8216:[0,.69444,0,0,.27778],8217:[0,.69444,0,0,.27778],8220:[0,.69444,0,0,.5],8221:[0,.69444,0,0,.5]},"Script-Regular":{32:[0,0,0,0,.25],65:[0,.7,.22925,0,.80253],66:[0,.7,.04087,0,.90757],67:[0,.7,.1689,0,.66619],68:[0,.7,.09371,0,.77443],69:[0,.7,.18583,0,.56162],70:[0,.7,.13634,0,.89544],71:[0,.7,.17322,0,.60961],72:[0,.7,.29694,0,.96919],73:[0,.7,.19189,0,.80907],74:[.27778,.7,.19189,0,1.05159],75:[0,.7,.31259,0,.91364],76:[0,.7,.19189,0,.87373],77:[0,.7,.15981,0,1.08031],78:[0,.7,.3525,0,.9015],79:[0,.7,.08078,0,.73787],80:[0,.7,.08078,0,1.01262],81:[0,.7,.03305,0,.88282],82:[0,.7,.06259,0,.85],83:[0,.7,.19189,0,.86767],84:[0,.7,.29087,0,.74697],85:[0,.7,.25815,0,.79996],86:[0,.7,.27523,0,.62204],87:[0,.7,.27523,0,.80532],88:[0,.7,.26006,0,.94445],89:[0,.7,.2939,0,.70961],90:[0,.7,.24037,0,.8212],160:[0,0,0,0,.25]},"Size1-Regular":{32:[0,0,0,0,.25],40:[.35001,.85,0,0,.45834],41:[.35001,.85,0,0,.45834],47:[.35001,.85,0,0,.57778],91:[.35001,.85,0,0,.41667],92:[.35001,.85,0,0,.57778],93:[.35001,.85,0,0,.41667],123:[.35001,.85,0,0,.58334],125:[.35001,.85,0,0,.58334],160:[0,0,0,0,.25],710:[0,.72222,0,0,.55556],732:[0,.72222,0,0,.55556],770:[0,.72222,0,0,.55556],771:[0,.72222,0,0,.55556],8214:[-99e-5,.601,0,0,.77778],8593:[1e-5,.6,0,0,.66667],8595:[1e-5,.6,0,0,.66667],8657:[1e-5,.6,0,0,.77778],8659:[1e-5,.6,0,0,.77778],8719:[.25001,.75,0,0,.94445],8720:[.25001,.75,0,0,.94445],8721:[.25001,.75,0,0,1.05556],8730:[.35001,.85,0,0,1],8739:[-.00599,.606,0,0,.33333],8741:[-.00599,.606,0,0,.55556],8747:[.30612,.805,.19445,0,.47222],8748:[.306,.805,.19445,0,.47222],8749:[.306,.805,.19445,0,.47222],8750:[.30612,.805,.19445,0,.47222],8896:[.25001,.75,0,0,.83334],8897:[.25001,.75,0,0,.83334],8898:[.25001,.75,0,0,.83334],8899:[.25001,.75,0,0,.83334],8968:[.35001,.85,0,0,.47222],8969:[.35001,.85,0,0,.47222],8970:[.35001,.85,0,0,.47222],8971:[.35001,.85,0,0,.47222],9168:[-99e-5,.601,0,0,.66667],10216:[.35001,.85,0,0,.47222],10217:[.35001,.85,0,0,.47222],10752:[.25001,.75,0,0,1.11111],10753:[.25001,.75,0,0,1.11111],10754:[.25001,.75,0,0,1.11111],10756:[.25001,.75,0,0,.83334],10758:[.25001,.75,0,0,.83334]},"Size2-Regular":{32:[0,0,0,0,.25],40:[.65002,1.15,0,0,.59722],41:[.65002,1.15,0,0,.59722],47:[.65002,1.15,0,0,.81111],91:[.65002,1.15,0,0,.47222],92:[.65002,1.15,0,0,.81111],93:[.65002,1.15,0,0,.47222],123:[.65002,1.15,0,0,.66667],125:[.65002,1.15,0,0,.66667],160:[0,0,0,0,.25],710:[0,.75,0,0,1],732:[0,.75,0,0,1],770:[0,.75,0,0,1],771:[0,.75,0,0,1],8719:[.55001,1.05,0,0,1.27778],8720:[.55001,1.05,0,0,1.27778],8721:[.55001,1.05,0,0,1.44445],8730:[.65002,1.15,0,0,1],8747:[.86225,1.36,.44445,0,.55556],8748:[.862,1.36,.44445,0,.55556],8749:[.862,1.36,.44445,0,.55556],8750:[.86225,1.36,.44445,0,.55556],8896:[.55001,1.05,0,0,1.11111],8897:[.55001,1.05,0,0,1.11111],8898:[.55001,1.05,0,0,1.11111],8899:[.55001,1.05,0,0,1.11111],8968:[.65002,1.15,0,0,.52778],8969:[.65002,1.15,0,0,.52778],8970:[.65002,1.15,0,0,.52778],8971:[.65002,1.15,0,0,.52778],10216:[.65002,1.15,0,0,.61111],10217:[.65002,1.15,0,0,.61111],10752:[.55001,1.05,0,0,1.51112],10753:[.55001,1.05,0,0,1.51112],10754:[.55001,1.05,0,0,1.51112],10756:[.55001,1.05,0,0,1.11111],10758:[.55001,1.05,0,0,1.11111]},"Size3-Regular":{32:[0,0,0,0,.25],40:[.95003,1.45,0,0,.73611],41:[.95003,1.45,0,0,.73611],47:[.95003,1.45,0,0,1.04445],91:[.95003,1.45,0,0,.52778],92:[.95003,1.45,0,0,1.04445],93:[.95003,1.45,0,0,.52778],123:[.95003,1.45,0,0,.75],125:[.95003,1.45,0,0,.75],160:[0,0,0,0,.25],710:[0,.75,0,0,1.44445],732:[0,.75,0,0,1.44445],770:[0,.75,0,0,1.44445],771:[0,.75,0,0,1.44445],8730:[.95003,1.45,0,0,1],8968:[.95003,1.45,0,0,.58334],8969:[.95003,1.45,0,0,.58334],8970:[.95003,1.45,0,0,.58334],8971:[.95003,1.45,0,0,.58334],10216:[.95003,1.45,0,0,.75],10217:[.95003,1.45,0,0,.75]},"Size4-Regular":{32:[0,0,0,0,.25],40:[1.25003,1.75,0,0,.79167],41:[1.25003,1.75,0,0,.79167],47:[1.25003,1.75,0,0,1.27778],91:[1.25003,1.75,0,0,.58334],92:[1.25003,1.75,0,0,1.27778],93:[1.25003,1.75,0,0,.58334],123:[1.25003,1.75,0,0,.80556],125:[1.25003,1.75,0,0,.80556],160:[0,0,0,0,.25],710:[0,.825,0,0,1.8889],732:[0,.825,0,0,1.8889],770:[0,.825,0,0,1.8889],771:[0,.825,0,0,1.8889],8730:[1.25003,1.75,0,0,1],8968:[1.25003,1.75,0,0,.63889],8969:[1.25003,1.75,0,0,.63889],8970:[1.25003,1.75,0,0,.63889],8971:[1.25003,1.75,0,0,.63889],9115:[.64502,1.155,0,0,.875],9116:[1e-5,.6,0,0,.875],9117:[.64502,1.155,0,0,.875],9118:[.64502,1.155,0,0,.875],9119:[1e-5,.6,0,0,.875],9120:[.64502,1.155,0,0,.875],9121:[.64502,1.155,0,0,.66667],9122:[-99e-5,.601,0,0,.66667],9123:[.64502,1.155,0,0,.66667],9124:[.64502,1.155,0,0,.66667],9125:[-99e-5,.601,0,0,.66667],9126:[.64502,1.155,0,0,.66667],9127:[1e-5,.9,0,0,.88889],9128:[.65002,1.15,0,0,.88889],9129:[.90001,0,0,0,.88889],9130:[0,.3,0,0,.88889],9131:[1e-5,.9,0,0,.88889],9132:[.65002,1.15,0,0,.88889],9133:[.90001,0,0,0,.88889],9143:[.88502,.915,0,0,1.05556],10216:[1.25003,1.75,0,0,.80556],10217:[1.25003,1.75,0,0,.80556],57344:[-.00499,.605,0,0,1.05556],57345:[-.00499,.605,0,0,1.05556],57680:[0,.12,0,0,.45],57681:[0,.12,0,0,.45],57682:[0,.12,0,0,.45],57683:[0,.12,0,0,.45]},"Typewriter-Regular":{32:[0,0,0,0,.525],33:[0,.61111,0,0,.525],34:[0,.61111,0,0,.525],35:[0,.61111,0,0,.525],36:[.08333,.69444,0,0,.525],37:[.08333,.69444,0,0,.525],38:[0,.61111,0,0,.525],39:[0,.61111,0,0,.525],40:[.08333,.69444,0,0,.525],41:[.08333,.69444,0,0,.525],42:[0,.52083,0,0,.525],43:[-.08056,.53055,0,0,.525],44:[.13889,.125,0,0,.525],45:[-.08056,.53055,0,0,.525],46:[0,.125,0,0,.525],47:[.08333,.69444,0,0,.525],48:[0,.61111,0,0,.525],49:[0,.61111,0,0,.525],50:[0,.61111,0,0,.525],51:[0,.61111,0,0,.525],52:[0,.61111,0,0,.525],53:[0,.61111,0,0,.525],54:[0,.61111,0,0,.525],55:[0,.61111,0,0,.525],56:[0,.61111,0,0,.525],57:[0,.61111,0,0,.525],58:[0,.43056,0,0,.525],59:[.13889,.43056,0,0,.525],60:[-.05556,.55556,0,0,.525],61:[-.19549,.41562,0,0,.525],62:[-.05556,.55556,0,0,.525],63:[0,.61111,0,0,.525],64:[0,.61111,0,0,.525],65:[0,.61111,0,0,.525],66:[0,.61111,0,0,.525],67:[0,.61111,0,0,.525],68:[0,.61111,0,0,.525],69:[0,.61111,0,0,.525],70:[0,.61111,0,0,.525],71:[0,.61111,0,0,.525],72:[0,.61111,0,0,.525],73:[0,.61111,0,0,.525],74:[0,.61111,0,0,.525],75:[0,.61111,0,0,.525],76:[0,.61111,0,0,.525],77:[0,.61111,0,0,.525],78:[0,.61111,0,0,.525],79:[0,.61111,0,0,.525],80:[0,.61111,0,0,.525],81:[.13889,.61111,0,0,.525],82:[0,.61111,0,0,.525],83:[0,.61111,0,0,.525],84:[0,.61111,0,0,.525],85:[0,.61111,0,0,.525],86:[0,.61111,0,0,.525],87:[0,.61111,0,0,.525],88:[0,.61111,0,0,.525],89:[0,.61111,0,0,.525],90:[0,.61111,0,0,.525],91:[.08333,.69444,0,0,.525],92:[.08333,.69444,0,0,.525],93:[.08333,.69444,0,0,.525],94:[0,.61111,0,0,.525],95:[.09514,0,0,0,.525],96:[0,.61111,0,0,.525],97:[0,.43056,0,0,.525],98:[0,.61111,0,0,.525],99:[0,.43056,0,0,.525],100:[0,.61111,0,0,.525],101:[0,.43056,0,0,.525],102:[0,.61111,0,0,.525],103:[.22222,.43056,0,0,.525],104:[0,.61111,0,0,.525],105:[0,.61111,0,0,.525],106:[.22222,.61111,0,0,.525],107:[0,.61111,0,0,.525],108:[0,.61111,0,0,.525],109:[0,.43056,0,0,.525],110:[0,.43056,0,0,.525],111:[0,.43056,0,0,.525],112:[.22222,.43056,0,0,.525],113:[.22222,.43056,0,0,.525],114:[0,.43056,0,0,.525],115:[0,.43056,0,0,.525],116:[0,.55358,0,0,.525],117:[0,.43056,0,0,.525],118:[0,.43056,0,0,.525],119:[0,.43056,0,0,.525],120:[0,.43056,0,0,.525],121:[.22222,.43056,0,0,.525],122:[0,.43056,0,0,.525],123:[.08333,.69444,0,0,.525],124:[.08333,.69444,0,0,.525],125:[.08333,.69444,0,0,.525],126:[0,.61111,0,0,.525],127:[0,.61111,0,0,.525],160:[0,0,0,0,.525],176:[0,.61111,0,0,.525],184:[.19445,0,0,0,.525],305:[0,.43056,0,0,.525],567:[.22222,.43056,0,0,.525],711:[0,.56597,0,0,.525],713:[0,.56555,0,0,.525],714:[0,.61111,0,0,.525],715:[0,.61111,0,0,.525],728:[0,.61111,0,0,.525],730:[0,.61111,0,0,.525],770:[0,.61111,0,0,.525],771:[0,.61111,0,0,.525],776:[0,.61111,0,0,.525],915:[0,.61111,0,0,.525],916:[0,.61111,0,0,.525],920:[0,.61111,0,0,.525],923:[0,.61111,0,0,.525],926:[0,.61111,0,0,.525],928:[0,.61111,0,0,.525],931:[0,.61111,0,0,.525],933:[0,.61111,0,0,.525],934:[0,.61111,0,0,.525],936:[0,.61111,0,0,.525],937:[0,.61111,0,0,.525],8216:[0,.61111,0,0,.525],8217:[0,.61111,0,0,.525],8242:[0,.61111,0,0,.525],9251:[.11111,.21944,0,0,.525]}},Ra={slant:[.25,.25,.25],space:[0,0,0],stretch:[0,0,0],shrink:[0,0,0],xHeight:[.431,.431,.431],quad:[1,1.171,1.472],extraSpace:[0,0,0],num1:[.677,.732,.925],num2:[.394,.384,.387],num3:[.444,.471,.504],denom1:[.686,.752,1.025],denom2:[.345,.344,.532],sup1:[.413,.503,.504],sup2:[.363,.431,.404],sup3:[.289,.286,.294],sub1:[.15,.143,.2],sub2:[.247,.286,.4],supDrop:[.386,.353,.494],subDrop:[.05,.071,.1],delim1:[2.39,1.7,1.98],delim2:[1.01,1.157,1.42],axisHeight:[.25,.25,.25],defaultRuleThickness:[.04,.049,.049],bigOpSpacing1:[.111,.111,.111],bigOpSpacing2:[.166,.166,.166],bigOpSpacing3:[.2,.2,.2],bigOpSpacing4:[.6,.611,.611],bigOpSpacing5:[.1,.143,.143],sqrtRuleThickness:[.04,.04,.04],ptPerEm:[10,10,10],doubleRuleSep:[.2,.2,.2],arrayRuleWidth:[.04,.04,.04],fboxsep:[.3,.3,.3],fboxrule:[.04,.04,.04]},vn={Å:"A",Ð:"D",Þ:"o",å:"a",ð:"d",þ:"o",А:"A",Б:"B",В:"B",Г:"F",Д:"A",Е:"E",Ж:"K",З:"3",И:"N",Й:"N",К:"K",Л:"N",М:"M",Н:"H",О:"O",П:"N",Р:"P",С:"C",Т:"T",У:"y",Ф:"O",Х:"X",Ц:"U",Ч:"h",Ш:"W",Щ:"W",Ъ:"B",Ы:"X",Ь:"B",Э:"3",Ю:"X",Я:"R",а:"a",б:"b",в:"a",г:"r",д:"y",е:"e",ж:"m",з:"e",и:"n",й:"n",к:"n",л:"n",м:"m",н:"n",о:"o",п:"n",р:"p",с:"c",т:"o",у:"y",ф:"b",х:"x",ц:"n",ч:"n",ш:"w",щ:"w",ъ:"a",ы:"m",ь:"a",э:"e",ю:"m",я:"r"};function vh(a,e){Ne[a]=e}function $r(a,e,t){if(!Ne[e])throw new Error("Font metrics not found for font: "+e+".");var r=a.charCodeAt(0),n=Ne[e][r];if(!n&&a[0]in vn&&(r=vn[a[0]].charCodeAt(0),n=Ne[e][r]),!n&&t==="text"&&xs(r)&&(n=Ne[e][77]),n)return{depth:n[0],height:n[1],italic:n[2],skew:n[3],width:n[4]}}var $a={};function bh(a){var e;if(a>=5?e=0:a>=3?e=1:e=2,!$a[e]){var t=$a[e]={cssEmPerMu:Ra.quad[e]/18};for(var r of Object.keys(Ra))t[r]=Ra[r][e]}return $a[e]}var ee={math:{},text:{}};function i(a,e,t,r,n,s){ee[a][n]={font:e,group:t,replace:r},s&&r&&(ee[a][r]=ee[a][n])}var l="math",A="text",d="main",g="ams",te="accent-token",$="bin",we="close",Pt="inner",O="mathord",le="op-token",_e="open",Zt="punct",v="rel",et="spacing",w="textord";i(l,d,v,"≡","\\equiv",!0);i(l,d,v,"≺","\\prec",!0);i(l,d,v,"≻","\\succ",!0);i(l,d,v,"∼","\\sim",!0);i(l,d,v,"⊥","\\perp");i(l,d,v,"⪯","\\preceq",!0);i(l,d,v,"⪰","\\succeq",!0);i(l,d,v,"≃","\\simeq",!0);i(l,d,v,"∣","\\mid",!0);i(l,d,v,"≪","\\ll",!0);i(l,d,v,"≫","\\gg",!0);i(l,d,v,"≍","\\asymp",!0);i(l,d,v,"∥","\\parallel");i(l,d,v,"⋈","\\bowtie",!0);i(l,d,v,"⌣","\\smile",!0);i(l,d,v,"⊑","\\sqsubseteq",!0);i(l,d,v,"⊒","\\sqsupseteq",!0);i(l,d,v,"≐","\\doteq",!0);i(l,d,v,"⌢","\\frown",!0);i(l,d,v,"∋","\\ni",!0);i(l,d,v,"∝","\\propto",!0);i(l,d,v,"⊢","\\vdash",!0);i(l,d,v,"⊣","\\dashv",!0);i(l,d,v,"∋","\\owns");i(l,d,Zt,".","\\ldotp");i(l,d,Zt,"⋅","\\cdotp");i(l,d,Zt,"⋅","·");i(A,d,w,"⋅","·");i(l,d,w,"#","\\#");i(A,d,w,"#","\\#");i(l,d,w,"&","\\&");i(A,d,w,"&","\\&");i(l,d,w,"ℵ","\\aleph",!0);i(l,d,w,"∀","\\forall",!0);i(l,d,w,"ℏ","\\hbar",!0);i(l,d,w,"∃","\\exists",!0);i(l,d,w,"∇","\\nabla",!0);i(l,d,w,"♭","\\flat",!0);i(l,d,w,"ℓ","\\ell",!0);i(l,d,w,"♮","\\natural",!0);i(l,d,w,"♣","\\clubsuit",!0);i(l,d,w,"℘","\\wp",!0);i(l,d,w,"♯","\\sharp",!0);i(l,d,w,"♢","\\diamondsuit",!0);i(l,d,w,"ℜ","\\Re",!0);i(l,d,w,"♡","\\heartsuit",!0);i(l,d,w,"ℑ","\\Im",!0);i(l,d,w,"♠","\\spadesuit",!0);i(l,d,w,"§","\\S",!0);i(A,d,w,"§","\\S");i(l,d,w,"¶","\\P",!0);i(A,d,w,"¶","\\P");i(l,d,w,"†","\\dag");i(A,d,w,"†","\\dag");i(A,d,w,"†","\\textdagger");i(l,d,w,"‡","\\ddag");i(A,d,w,"‡","\\ddag");i(A,d,w,"‡","\\textdaggerdbl");i(l,d,we,"⎱","\\rmoustache",!0);i(l,d,_e,"⎰","\\lmoustache",!0);i(l,d,we,"⟯","\\rgroup",!0);i(l,d,_e,"⟮","\\lgroup",!0);i(l,d,$,"∓","\\mp",!0);i(l,d,$,"⊖","\\ominus",!0);i(l,d,$,"⊎","\\uplus",!0);i(l,d,$,"⊓","\\sqcap",!0);i(l,d,$,"∗","\\ast");i(l,d,$,"⊔","\\sqcup",!0);i(l,d,$,"◯","\\bigcirc",!0);i(l,d,$,"∙","\\bullet",!0);i(l,d,$,"‡","\\ddagger");i(l,d,$,"≀","\\wr",!0);i(l,d,$,"⨿","\\amalg");i(l,d,$,"&","\\And");i(l,d,v,"⟵","\\longleftarrow",!0);i(l,d,v,"⇐","\\Leftarrow",!0);i(l,d,v,"⟸","\\Longleftarrow",!0);i(l,d,v,"⟶","\\longrightarrow",!0);i(l,d,v,"⇒","\\Rightarrow",!0);i(l,d,v,"⟹","\\Longrightarrow",!0);i(l,d,v,"↔","\\leftrightarrow",!0);i(l,d,v,"⟷","\\longleftrightarrow",!0);i(l,d,v,"⇔","\\Leftrightarrow",!0);i(l,d,v,"⟺","\\Longleftrightarrow",!0);i(l,d,v,"↦","\\mapsto",!0);i(l,d,v,"⟼","\\longmapsto",!0);i(l,d,v,"↗","\\nearrow",!0);i(l,d,v,"↩","\\hookleftarrow",!0);i(l,d,v,"↪","\\hookrightarrow",!0);i(l,d,v,"↘","\\searrow",!0);i(l,d,v,"↼","\\leftharpoonup",!0);i(l,d,v,"⇀","\\rightharpoonup",!0);i(l,d,v,"↙","\\swarrow",!0);i(l,d,v,"↽","\\leftharpoondown",!0);i(l,d,v,"⇁","\\rightharpoondown",!0);i(l,d,v,"↖","\\nwarrow",!0);i(l,d,v,"⇌","\\rightleftharpoons",!0);i(l,g,v,"≮","\\nless",!0);i(l,g,v,"","\\@nleqslant");i(l,g,v,"","\\@nleqq");i(l,g,v,"⪇","\\lneq",!0);i(l,g,v,"≨","\\lneqq",!0);i(l,g,v,"","\\@lvertneqq");i(l,g,v,"⋦","\\lnsim",!0);i(l,g,v,"⪉","\\lnapprox",!0);i(l,g,v,"⊀","\\nprec",!0);i(l,g,v,"⋠","\\npreceq",!0);i(l,g,v,"⋨","\\precnsim",!0);i(l,g,v,"⪹","\\precnapprox",!0);i(l,g,v,"≁","\\nsim",!0);i(l,g,v,"","\\@nshortmid");i(l,g,v,"∤","\\nmid",!0);i(l,g,v,"⊬","\\nvdash",!0);i(l,g,v,"⊭","\\nvDash",!0);i(l,g,v,"⋪","\\ntriangleleft");i(l,g,v,"⋬","\\ntrianglelefteq",!0);i(l,g,v,"⊊","\\subsetneq",!0);i(l,g,v,"","\\@varsubsetneq");i(l,g,v,"⫋","\\subsetneqq",!0);i(l,g,v,"","\\@varsubsetneqq");i(l,g,v,"≯","\\ngtr",!0);i(l,g,v,"","\\@ngeqslant");i(l,g,v,"","\\@ngeqq");i(l,g,v,"⪈","\\gneq",!0);i(l,g,v,"≩","\\gneqq",!0);i(l,g,v,"","\\@gvertneqq");i(l,g,v,"⋧","\\gnsim",!0);i(l,g,v,"⪊","\\gnapprox",!0);i(l,g,v,"⊁","\\nsucc",!0);i(l,g,v,"⋡","\\nsucceq",!0);i(l,g,v,"⋩","\\succnsim",!0);i(l,g,v,"⪺","\\succnapprox",!0);i(l,g,v,"≆","\\ncong",!0);i(l,g,v,"","\\@nshortparallel");i(l,g,v,"∦","\\nparallel",!0);i(l,g,v,"⊯","\\nVDash",!0);i(l,g,v,"⋫","\\ntriangleright");i(l,g,v,"⋭","\\ntrianglerighteq",!0);i(l,g,v,"","\\@nsupseteqq");i(l,g,v,"⊋","\\supsetneq",!0);i(l,g,v,"","\\@varsupsetneq");i(l,g,v,"⫌","\\supsetneqq",!0);i(l,g,v,"","\\@varsupsetneqq");i(l,g,v,"⊮","\\nVdash",!0);i(l,g,v,"⪵","\\precneqq",!0);i(l,g,v,"⪶","\\succneqq",!0);i(l,g,v,"","\\@nsubseteqq");i(l,g,$,"⊴","\\unlhd");i(l,g,$,"⊵","\\unrhd");i(l,g,v,"↚","\\nleftarrow",!0);i(l,g,v,"↛","\\nrightarrow",!0);i(l,g,v,"⇍","\\nLeftarrow",!0);i(l,g,v,"⇏","\\nRightarrow",!0);i(l,g,v,"↮","\\nleftrightarrow",!0);i(l,g,v,"⇎","\\nLeftrightarrow",!0);i(l,g,v,"△","\\vartriangle");i(l,g,w,"ℏ","\\hslash");i(l,g,w,"▽","\\triangledown");i(l,g,w,"◊","\\lozenge");i(l,g,w,"Ⓢ","\\circledS");i(l,g,w,"®","\\circledR");i(A,g,w,"®","\\circledR");i(l,g,w,"∡","\\measuredangle",!0);i(l,g,w,"∄","\\nexists");i(l,g,w,"℧","\\mho");i(l,g,w,"Ⅎ","\\Finv",!0);i(l,g,w,"⅁","\\Game",!0);i(l,g,w,"‵","\\backprime");i(l,g,w,"▲","\\blacktriangle");i(l,g,w,"▼","\\blacktriangledown");i(l,g,w,"■","\\blacksquare");i(l,g,w,"⧫","\\blacklozenge");i(l,g,w,"★","\\bigstar");i(l,g,w,"∢","\\sphericalangle",!0);i(l,g,w,"∁","\\complement",!0);i(l,g,w,"ð","\\eth",!0);i(A,d,w,"ð","ð");i(l,g,w,"╱","\\diagup");i(l,g,w,"╲","\\diagdown");i(l,g,w,"□","\\square");i(l,g,w,"□","\\Box");i(l,g,w,"◊","\\Diamond");i(l,g,w,"¥","\\yen",!0);i(A,g,w,"¥","\\yen",!0);i(l,g,w,"✓","\\checkmark",!0);i(A,g,w,"✓","\\checkmark");i(l,g,w,"ℶ","\\beth",!0);i(l,g,w,"ℸ","\\daleth",!0);i(l,g,w,"ℷ","\\gimel",!0);i(l,g,w,"ϝ","\\digamma",!0);i(l,g,w,"ϰ","\\varkappa");i(l,g,_e,"┌","\\@ulcorner",!0);i(l,g,we,"┐","\\@urcorner",!0);i(l,g,_e,"└","\\@llcorner",!0);i(l,g,we,"┘","\\@lrcorner",!0);i(l,g,v,"≦","\\leqq",!0);i(l,g,v,"⩽","\\leqslant",!0);i(l,g,v,"⪕","\\eqslantless",!0);i(l,g,v,"≲","\\lesssim",!0);i(l,g,v,"⪅","\\lessapprox",!0);i(l,g,v,"≊","\\approxeq",!0);i(l,g,$,"⋖","\\lessdot");i(l,g,v,"⋘","\\lll",!0);i(l,g,v,"≶","\\lessgtr",!0);i(l,g,v,"⋚","\\lesseqgtr",!0);i(l,g,v,"⪋","\\lesseqqgtr",!0);i(l,g,v,"≑","\\doteqdot");i(l,g,v,"≓","\\risingdotseq",!0);i(l,g,v,"≒","\\fallingdotseq",!0);i(l,g,v,"∽","\\backsim",!0);i(l,g,v,"⋍","\\backsimeq",!0);i(l,g,v,"⫅","\\subseteqq",!0);i(l,g,v,"⋐","\\Subset",!0);i(l,g,v,"⊏","\\sqsubset",!0);i(l,g,v,"≼","\\preccurlyeq",!0);i(l,g,v,"⋞","\\curlyeqprec",!0);i(l,g,v,"≾","\\precsim",!0);i(l,g,v,"⪷","\\precapprox",!0);i(l,g,v,"⊲","\\vartriangleleft");i(l,g,v,"⊴","\\trianglelefteq");i(l,g,v,"⊨","\\vDash",!0);i(l,g,v,"⊪","\\Vvdash",!0);i(l,g,v,"⌣","\\smallsmile");i(l,g,v,"⌢","\\smallfrown");i(l,g,v,"≏","\\bumpeq",!0);i(l,g,v,"≎","\\Bumpeq",!0);i(l,g,v,"≧","\\geqq",!0);i(l,g,v,"⩾","\\geqslant",!0);i(l,g,v,"⪖","\\eqslantgtr",!0);i(l,g,v,"≳","\\gtrsim",!0);i(l,g,v,"⪆","\\gtrapprox",!0);i(l,g,$,"⋗","\\gtrdot");i(l,g,v,"⋙","\\ggg",!0);i(l,g,v,"≷","\\gtrless",!0);i(l,g,v,"⋛","\\gtreqless",!0);i(l,g,v,"⪌","\\gtreqqless",!0);i(l,g,v,"≖","\\eqcirc",!0);i(l,g,v,"≗","\\circeq",!0);i(l,g,v,"≜","\\triangleq",!0);i(l,g,v,"∼","\\thicksim");i(l,g,v,"≈","\\thickapprox");i(l,g,v,"⫆","\\supseteqq",!0);i(l,g,v,"⋑","\\Supset",!0);i(l,g,v,"⊐","\\sqsupset",!0);i(l,g,v,"≽","\\succcurlyeq",!0);i(l,g,v,"⋟","\\curlyeqsucc",!0);i(l,g,v,"≿","\\succsim",!0);i(l,g,v,"⪸","\\succapprox",!0);i(l,g,v,"⊳","\\vartriangleright");i(l,g,v,"⊵","\\trianglerighteq");i(l,g,v,"⊩","\\Vdash",!0);i(l,g,v,"∣","\\shortmid");i(l,g,v,"∥","\\shortparallel");i(l,g,v,"≬","\\between",!0);i(l,g,v,"⋔","\\pitchfork",!0);i(l,g,v,"∝","\\varpropto");i(l,g,v,"◀","\\blacktriangleleft");i(l,g,v,"∴","\\therefore",!0);i(l,g,v,"∍","\\backepsilon");i(l,g,v,"▶","\\blacktriangleright");i(l,g,v,"∵","\\because",!0);i(l,g,v,"⋘","\\llless");i(l,g,v,"⋙","\\gggtr");i(l,g,$,"⊲","\\lhd");i(l,g,$,"⊳","\\rhd");i(l,g,v,"≂","\\eqsim",!0);i(l,d,v,"⋈","\\Join");i(l,g,v,"≑","\\Doteq",!0);i(l,g,$,"∔","\\dotplus",!0);i(l,g,$,"∖","\\smallsetminus");i(l,g,$,"⋒","\\Cap",!0);i(l,g,$,"⋓","\\Cup",!0);i(l,g,$,"⩞","\\doublebarwedge",!0);i(l,g,$,"⊟","\\boxminus",!0);i(l,g,$,"⊞","\\boxplus",!0);i(l,g,$,"⋇","\\divideontimes",!0);i(l,g,$,"⋉","\\ltimes",!0);i(l,g,$,"⋊","\\rtimes",!0);i(l,g,$,"⋋","\\leftthreetimes",!0);i(l,g,$,"⋌","\\rightthreetimes",!0);i(l,g,$,"⋏","\\curlywedge",!0);i(l,g,$,"⋎","\\curlyvee",!0);i(l,g,$,"⊝","\\circleddash",!0);i(l,g,$,"⊛","\\circledast",!0);i(l,g,$,"⋅","\\centerdot");i(l,g,$,"⊺","\\intercal",!0);i(l,g,$,"⋒","\\doublecap");i(l,g,$,"⋓","\\doublecup");i(l,g,$,"⊠","\\boxtimes",!0);i(l,g,v,"⇢","\\dashrightarrow",!0);i(l,g,v,"⇠","\\dashleftarrow",!0);i(l,g,v,"⇇","\\leftleftarrows",!0);i(l,g,v,"⇆","\\leftrightarrows",!0);i(l,g,v,"⇚","\\Lleftarrow",!0);i(l,g,v,"↞","\\twoheadleftarrow",!0);i(l,g,v,"↢","\\leftarrowtail",!0);i(l,g,v,"↫","\\looparrowleft",!0);i(l,g,v,"⇋","\\leftrightharpoons",!0);i(l,g,v,"↶","\\curvearrowleft",!0);i(l,g,v,"↺","\\circlearrowleft",!0);i(l,g,v,"↰","\\Lsh",!0);i(l,g,v,"⇈","\\upuparrows",!0);i(l,g,v,"↿","\\upharpoonleft",!0);i(l,g,v,"⇃","\\downharpoonleft",!0);i(l,d,v,"⊶","\\origof",!0);i(l,d,v,"⊷","\\imageof",!0);i(l,g,v,"⊸","\\multimap",!0);i(l,g,v,"↭","\\leftrightsquigarrow",!0);i(l,g,v,"⇉","\\rightrightarrows",!0);i(l,g,v,"⇄","\\rightleftarrows",!0);i(l,g,v,"↠","\\twoheadrightarrow",!0);i(l,g,v,"↣","\\rightarrowtail",!0);i(l,g,v,"↬","\\looparrowright",!0);i(l,g,v,"↷","\\curvearrowright",!0);i(l,g,v,"↻","\\circlearrowright",!0);i(l,g,v,"↱","\\Rsh",!0);i(l,g,v,"⇊","\\downdownarrows",!0);i(l,g,v,"↾","\\upharpoonright",!0);i(l,g,v,"⇂","\\downharpoonright",!0);i(l,g,v,"⇝","\\rightsquigarrow",!0);i(l,g,v,"⇝","\\leadsto");i(l,g,v,"⇛","\\Rrightarrow",!0);i(l,g,v,"↾","\\restriction");i(l,d,w,"‘","`");i(l,d,w,"$","\\$");i(A,d,w,"$","\\$");i(A,d,w,"$","\\textdollar");i(l,d,w,"%","\\%");i(A,d,w,"%","\\%");i(l,d,w,"_","\\_");i(A,d,w,"_","\\_");i(A,d,w,"_","\\textunderscore");i(l,d,w,"∠","\\angle",!0);i(l,d,w,"∞","\\infty",!0);i(l,d,w,"′","\\prime");i(l,d,w,"△","\\triangle");i(l,d,w,"Γ","\\Gamma",!0);i(l,d,w,"Δ","\\Delta",!0);i(l,d,w,"Θ","\\Theta",!0);i(l,d,w,"Λ","\\Lambda",!0);i(l,d,w,"Ξ","\\Xi",!0);i(l,d,w,"Π","\\Pi",!0);i(l,d,w,"Σ","\\Sigma",!0);i(l,d,w,"Υ","\\Upsilon",!0);i(l,d,w,"Φ","\\Phi",!0);i(l,d,w,"Ψ","\\Psi",!0);i(l,d,w,"Ω","\\Omega",!0);i(l,d,w,"A","Α");i(l,d,w,"B","Β");i(l,d,w,"E","Ε");i(l,d,w,"Z","Ζ");i(l,d,w,"H","Η");i(l,d,w,"I","Ι");i(l,d,w,"K","Κ");i(l,d,w,"M","Μ");i(l,d,w,"N","Ν");i(l,d,w,"O","Ο");i(l,d,w,"P","Ρ");i(l,d,w,"T","Τ");i(l,d,w,"X","Χ");i(l,d,w,"¬","\\neg",!0);i(l,d,w,"¬","\\lnot");i(l,d,w,"⊤","\\top");i(l,d,w,"⊥","\\bot");i(l,d,w,"∅","\\emptyset");i(l,g,w,"∅","\\varnothing");i(l,d,O,"α","\\alpha",!0);i(l,d,O,"β","\\beta",!0);i(l,d,O,"γ","\\gamma",!0);i(l,d,O,"δ","\\delta",!0);i(l,d,O,"ϵ","\\epsilon",!0);i(l,d,O,"ζ","\\zeta",!0);i(l,d,O,"η","\\eta",!0);i(l,d,O,"θ","\\theta",!0);i(l,d,O,"ι","\\iota",!0);i(l,d,O,"κ","\\kappa",!0);i(l,d,O,"λ","\\lambda",!0);i(l,d,O,"μ","\\mu",!0);i(l,d,O,"ν","\\nu",!0);i(l,d,O,"ξ","\\xi",!0);i(l,d,O,"ο","\\omicron",!0);i(l,d,O,"π","\\pi",!0);i(l,d,O,"ρ","\\rho",!0);i(l,d,O,"σ","\\sigma",!0);i(l,d,O,"τ","\\tau",!0);i(l,d,O,"υ","\\upsilon",!0);i(l,d,O,"ϕ","\\phi",!0);i(l,d,O,"χ","\\chi",!0);i(l,d,O,"ψ","\\psi",!0);i(l,d,O,"ω","\\omega",!0);i(l,d,O,"ε","\\varepsilon",!0);i(l,d,O,"ϑ","\\vartheta",!0);i(l,d,O,"ϖ","\\varpi",!0);i(l,d,O,"ϱ","\\varrho",!0);i(l,d,O,"ς","\\varsigma",!0);i(l,d,O,"φ","\\varphi",!0);i(l,d,$,"∗","*",!0);i(l,d,$,"+","+");i(l,d,$,"−","-",!0);i(l,d,$,"⋅","\\cdot",!0);i(l,d,$,"∘","\\circ",!0);i(l,d,$,"÷","\\div",!0);i(l,d,$,"±","\\pm",!0);i(l,d,$,"×","\\times",!0);i(l,d,$,"∩","\\cap",!0);i(l,d,$,"∪","\\cup",!0);i(l,d,$,"∖","\\setminus",!0);i(l,d,$,"∧","\\land");i(l,d,$,"∨","\\lor");i(l,d,$,"∧","\\wedge",!0);i(l,d,$,"∨","\\vee",!0);i(l,d,w,"√","\\surd");i(l,d,_e,"⟨","\\langle",!0);i(l,d,_e,"∣","\\lvert");i(l,d,_e,"∥","\\lVert");i(l,d,we,"?","?");i(l,d,we,"!","!");i(l,d,we,"⟩","\\rangle",!0);i(l,d,we,"∣","\\rvert");i(l,d,we,"∥","\\rVert");i(l,d,v,"=","=");i(l,d,v,":",":");i(l,d,v,"≈","\\approx",!0);i(l,d,v,"≅","\\cong",!0);i(l,d,v,"≥","\\ge");i(l,d,v,"≥","\\geq",!0);i(l,d,v,"←","\\gets");i(l,d,v,">","\\gt",!0);i(l,d,v,"∈","\\in",!0);i(l,d,v,"","\\@not");i(l,d,v,"⊂","\\subset",!0);i(l,d,v,"⊃","\\supset",!0);i(l,d,v,"⊆","\\subseteq",!0);i(l,d,v,"⊇","\\supseteq",!0);i(l,g,v,"⊈","\\nsubseteq",!0);i(l,g,v,"⊉","\\nsupseteq",!0);i(l,d,v,"⊨","\\models");i(l,d,v,"←","\\leftarrow",!0);i(l,d,v,"≤","\\le");i(l,d,v,"≤","\\leq",!0);i(l,d,v,"<","\\lt",!0);i(l,d,v,"→","\\rightarrow",!0);i(l,d,v,"→","\\to");i(l,g,v,"≱","\\ngeq",!0);i(l,g,v,"≰","\\nleq",!0);i(l,d,et," ","\\ ");i(l,d,et," ","\\space");i(l,d,et," ","\\nobreakspace");i(A,d,et," ","\\ ");i(A,d,et," "," ");i(A,d,et," ","\\space");i(A,d,et," ","\\nobreakspace");i(l,d,et,"","\\nobreak");i(l,d,et,"","\\allowbreak");i(l,d,Zt,",",",");i(l,d,Zt,";",";");i(l,g,$,"⊼","\\barwedge",!0);i(l,g,$,"⊻","\\veebar",!0);i(l,d,$,"⊙","\\odot",!0);i(l,d,$,"⊕","\\oplus",!0);i(l,d,$,"⊗","\\otimes",!0);i(l,d,w,"∂","\\partial",!0);i(l,d,$,"⊘","\\oslash",!0);i(l,g,$,"⊚","\\circledcirc",!0);i(l,g,$,"⊡","\\boxdot",!0);i(l,d,$,"△","\\bigtriangleup");i(l,d,$,"▽","\\bigtriangledown");i(l,d,$,"†","\\dagger");i(l,d,$,"⋄","\\diamond");i(l,d,$,"⋆","\\star");i(l,d,$,"◃","\\triangleleft");i(l,d,$,"▹","\\triangleright");i(l,d,_e,"{","\\{");i(A,d,w,"{","\\{");i(A,d,w,"{","\\textbraceleft");i(l,d,we,"}","\\}");i(A,d,w,"}","\\}");i(A,d,w,"}","\\textbraceright");i(l,d,_e,"{","\\lbrace");i(l,d,we,"}","\\rbrace");i(l,d,_e,"[","\\lbrack",!0);i(A,d,w,"[","\\lbrack",!0);i(l,d,we,"]","\\rbrack",!0);i(A,d,w,"]","\\rbrack",!0);i(l,d,_e,"(","\\lparen",!0);i(l,d,we,")","\\rparen",!0);i(A,d,w,"<","\\textless",!0);i(A,d,w,">","\\textgreater",!0);i(l,d,_e,"⌊","\\lfloor",!0);i(l,d,we,"⌋","\\rfloor",!0);i(l,d,_e,"⌈","\\lceil",!0);i(l,d,we,"⌉","\\rceil",!0);i(l,d,w,"\\","\\backslash");i(l,d,w,"∣","|");i(l,d,w,"∣","\\vert");i(A,d,w,"|","\\textbar",!0);i(l,d,w,"∥","\\|");i(l,d,w,"∥","\\Vert");i(A,d,w,"∥","\\textbardbl");i(A,d,w,"~","\\textasciitilde");i(A,d,w,"\\","\\textbackslash");i(A,d,w,"^","\\textasciicircum");i(l,d,v,"↑","\\uparrow",!0);i(l,d,v,"⇑","\\Uparrow",!0);i(l,d,v,"↓","\\downarrow",!0);i(l,d,v,"⇓","\\Downarrow",!0);i(l,d,v,"↕","\\updownarrow",!0);i(l,d,v,"⇕","\\Updownarrow",!0);i(l,d,le,"∐","\\coprod");i(l,d,le,"⋁","\\bigvee");i(l,d,le,"⋀","\\bigwedge");i(l,d,le,"⨄","\\biguplus");i(l,d,le,"⋂","\\bigcap");i(l,d,le,"⋃","\\bigcup");i(l,d,le,"∫","\\int");i(l,d,le,"∫","\\intop");i(l,d,le,"∬","\\iint");i(l,d,le,"∭","\\iiint");i(l,d,le,"∏","\\prod");i(l,d,le,"∑","\\sum");i(l,d,le,"⨂","\\bigotimes");i(l,d,le,"⨁","\\bigoplus");i(l,d,le,"⨀","\\bigodot");i(l,d,le,"∮","\\oint");i(l,d,le,"∯","\\oiint");i(l,d,le,"∰","\\oiiint");i(l,d,le,"⨆","\\bigsqcup");i(l,d,le,"∫","\\smallint");i(A,d,Pt,"…","\\textellipsis");i(l,d,Pt,"…","\\mathellipsis");i(A,d,Pt,"…","\\ldots",!0);i(l,d,Pt,"…","\\ldots",!0);i(l,d,Pt,"⋯","\\@cdots",!0);i(l,d,Pt,"⋱","\\ddots",!0);i(l,d,w,"⋮","\\varvdots");i(A,d,w,"⋮","\\varvdots");i(l,d,te,"ˊ","\\acute");i(l,d,te,"ˋ","\\grave");i(l,d,te,"¨","\\ddot");i(l,d,te,"~","\\tilde");i(l,d,te,"ˉ","\\bar");i(l,d,te,"˘","\\breve");i(l,d,te,"ˇ","\\check");i(l,d,te,"^","\\hat");i(l,d,te,"⃗","\\vec");i(l,d,te,"˙","\\dot");i(l,d,te,"˚","\\mathring");i(l,d,O,"","\\@imath");i(l,d,O,"","\\@jmath");i(l,d,w,"ı","ı");i(l,d,w,"ȷ","ȷ");i(A,d,w,"ı","\\i",!0);i(A,d,w,"ȷ","\\j",!0);i(A,d,w,"ß","\\ss",!0);i(A,d,w,"æ","\\ae",!0);i(A,d,w,"œ","\\oe",!0);i(A,d,w,"ø","\\o",!0);i(A,d,w,"Æ","\\AE",!0);i(A,d,w,"Œ","\\OE",!0);i(A,d,w,"Ø","\\O",!0);i(A,d,te,"ˊ","\\'");i(A,d,te,"ˋ","\\`");i(A,d,te,"ˆ","\\^");i(A,d,te,"˜","\\~");i(A,d,te,"ˉ","\\=");i(A,d,te,"˘","\\u");i(A,d,te,"˙","\\.");i(A,d,te,"¸","\\c");i(A,d,te,"˚","\\r");i(A,d,te,"ˇ","\\v");i(A,d,te,"¨",'\\"');i(A,d,te,"˝","\\H");i(A,d,te,"◯","\\textcircled");var Ms={"--":!0,"---":!0,"``":!0,"''":!0};i(A,d,w,"–","--",!0);i(A,d,w,"–","\\textendash");i(A,d,w,"—","---",!0);i(A,d,w,"—","\\textemdash");i(A,d,w,"‘","`",!0);i(A,d,w,"‘","\\textquoteleft");i(A,d,w,"’","'",!0);i(A,d,w,"’","\\textquoteright");i(A,d,w,"“","``",!0);i(A,d,w,"“","\\textquotedblleft");i(A,d,w,"”","''",!0);i(A,d,w,"”","\\textquotedblright");i(l,d,w,"°","\\degree",!0);i(A,d,w,"°","\\degree");i(A,d,w,"°","\\textdegree",!0);i(l,d,w,"£","\\pounds");i(l,d,w,"£","\\mathsterling",!0);i(A,d,w,"£","\\pounds");i(A,d,w,"£","\\textsterling",!0);i(l,g,w,"✠","\\maltese");i(A,g,w,"✠","\\maltese");var bn='0123456789/@."';for(var Ia=0;Ia<bn.length;Ia++){var wn=bn.charAt(Ia);i(l,d,w,wn,wn)}var yn='0123456789!@*()-=+";:?/.,';for(var Pa=0;Pa<yn.length;Pa++){var xn=yn.charAt(Pa);i(A,d,w,xn,xn)}var ga="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";for(var Ba=0;Ba<ga.length;Ba++){var aa=ga.charAt(Ba);i(l,d,O,aa,aa),i(A,d,w,aa,aa)}i(l,g,w,"C","ℂ");i(A,g,w,"C","ℂ");i(l,g,w,"H","ℍ");i(A,g,w,"H","ℍ");i(l,g,w,"N","ℕ");i(A,g,w,"N","ℕ");i(l,g,w,"P","ℙ");i(A,g,w,"P","ℙ");i(l,g,w,"Q","ℚ");i(A,g,w,"Q","ℚ");i(l,g,w,"R","ℝ");i(A,g,w,"R","ℝ");i(l,g,w,"Z","ℤ");i(A,g,w,"Z","ℤ");i(l,d,O,"h","ℎ");i(A,d,O,"h","ℎ");var F;for(var fe=0;fe<ga.length;fe++){var ne=ga.charAt(fe);F=String.fromCharCode(55349,56320+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56372+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56424+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56580+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56684+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56736+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56788+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56840+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56944+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),fe<26&&(F=String.fromCharCode(55349,56632+fe),i(l,d,O,ne,F),i(A,d,w,ne,F),F=String.fromCharCode(55349,56476+fe),i(l,d,O,ne,F),i(A,d,w,ne,F))}F="𝕜";i(l,d,O,"k",F);i(A,d,w,"k",F);for(var mt=0;mt<10;mt++){var nt=mt.toString();F=String.fromCharCode(55349,57294+mt),i(l,d,O,nt,F),i(A,d,w,nt,F),F=String.fromCharCode(55349,57314+mt),i(l,d,O,nt,F),i(A,d,w,nt,F),F=String.fromCharCode(55349,57324+mt),i(l,d,O,nt,F),i(A,d,w,nt,F),F=String.fromCharCode(55349,57334+mt),i(l,d,O,nt,F),i(A,d,w,nt,F)}var rr="ÐÞþ";for(var qa=0;qa<rr.length;qa++){var ra=rr.charAt(qa);i(l,d,O,ra,ra),i(A,d,w,ra,ra)}var nr={mathClass:"mathbf",textClass:"textbf",font:"Main-Bold"},kn={mathClass:"mathnormal",textClass:"textit",font:"Math-Italic"},Sn={mathClass:"boldsymbol",textClass:"boldsymbol",font:"Main-BoldItalic"},wh={mathClass:"mathscr",textClass:"textscr",font:"Script-Regular"},vt={mathClass:"",textClass:"",font:""},An={mathClass:"mathfrak",textClass:"textfrak",font:"Fraktur-Regular"},Tn={mathClass:"mathbb",textClass:"textbb",font:"AMS-Regular"},Mn={mathClass:"mathboldfrak",textClass:"textboldfrak",font:"Fraktur-Regular"},sr={mathClass:"mathsf",textClass:"textsf",font:"SansSerif-Regular"},ir={mathClass:"mathboldsf",textClass:"textboldsf",font:"SansSerif-Bold"},_n={mathClass:"mathitsf",textClass:"textitsf",font:"SansSerif-Italic"},or={mathClass:"mathtt",textClass:"texttt",font:"Typewriter-Regular"},zn=[nr,nr,kn,kn,Sn,Sn,wh,vt,vt,vt,An,An,Tn,Tn,Mn,Mn,sr,sr,ir,ir,_n,_n,vt,vt,or,or],yh=[nr,vt,sr,ir,or],xh=a=>{var e=a.charCodeAt(0),t=a.charCodeAt(1),r=(e-55296)*1024+(t-56320)+65536;if(119808<=r&&r<120484){var n=Math.floor((r-119808)/26);return zn[n]}else if(120782<=r&&r<=120831){var s=Math.floor((r-120782)/10);return yh[s]}else{if(r===120485||r===120486)return zn[0];if(120486<r&&r<120782)return vt;throw new _("Unsupported character: "+a)}},wa=function(e,t,r){if(ee[r][e]){var n=ee[r][e].replace;n&&(e=n)}return{value:e,metrics:$r(e,t,r)}},ve=function(e,t,r,n,s){var o=wa(e,t,r),h=o.metrics;e=o.value;var c;if(h){var m=h.italic;(r==="text"||n&&n.font==="mathit")&&(m=0),c=new Me(e,h.height,h.depth,m,h.skew,h.width,s)}else typeof console<"u"&&console.warn("No character metrics "+("for '"+e+"' in style '"+t+"' and mode '"+r+"'")),c=new Me(e,0,0,0,0,0,s);if(n){c.maxFontSize=n.sizeMultiplier,n.style.isTight()&&c.classes.push("mtight");var p=n.getColor();p&&(c.style.color=p)}return c},Ir=function(e,t,r,n){return n===void 0&&(n=[]),r.font==="boldsymbol"&&wa(e,"Main-Bold",t).metrics?ve(e,"Main-Bold",t,r,n.concat(["mathbf"])):e==="\\"||ee[t][e].font==="main"?ve(e,"Main-Regular",t,r,n):ve(e,"AMS-Regular",t,r,n.concat(["amsrm"]))},kh=function(e,t,r){return r!=="textord"&&wa(e,"Math-BoldItalic",t).metrics?{fontName:"Math-BoldItalic",fontClass:"boldsymbol"}:{fontName:"Main-Bold",fontClass:"mathbf"}},ya=function(e,t){var r=e.type==="mathord"?"mathord":"textord",n=e.mode,s=e.text,o=["mord"],h=t.font,c=t.fontFamily,m=t.fontWeight,p=t.fontShape,f=n==="math"||n==="text"&&!!h,x=f?h:c,b="",y="";if(s.charCodeAt(0)===55349){var k=xh(s);b=k.font,y=k[n+"Class"]}if(b)return ve(s,b,n,t,o.concat(y));if(x){var S,D;if(x==="boldsymbol"){var M=kh(s,n,r);S=M.fontName,D=[M.fontClass]}else f?(S=lr[h].fontName,D=[h]):(S=na(c,m,p),D=[c,m,p]);if(wa(s,S,n).metrics)return ve(s,S,n,t,o.concat(D));if(Object.prototype.hasOwnProperty.call(Ms,s)&&S.slice(0,10)==="Typewriter"){for(var C=[],B=0;B<s.length;B++)C.push(ve(s[B],S,n,t,o.concat(D)));return tt(C)}}if(r==="mathord")return ve(s,"Math-Italic",n,t,o.concat(["mathnormal"]));if(r==="textord"){var P=ee[n][s]&&ee[n][s].font;if(P==="ams"){var L=na("amsrm",m,p);return ve(s,L,n,t,o.concat("amsrm",m,p))}else if(P==="main"||!P){var N=na("textrm",m,p);return ve(s,N,n,t,o.concat(m,p))}else{var H=na(P,m,p);return ve(s,H,n,t,o.concat(H,m,p))}}else throw new Error("unexpected type: "+r+" in makeOrd")},Sh=(a,e)=>{if(it(a.classes)!==it(e.classes)||a.skew!==e.skew||a.maxFontSize!==e.maxFontSize||a.italic!==0&&a.hasClass("mathnormal"))return!1;if(a.classes.length===1){var t=a.classes[0];if(t==="mbin"||t==="mord")return!1}for(var r of Object.keys(a.style))if(a.style[r]!==e.style[r])return!1;for(var n of Object.keys(e.style))if(a.style[n]!==e.style[n])return!1;return!0},_s=a=>{for(var e=0;e<a.length-1;e++){var t=a[e],r=a[e+1];t instanceof Me&&r instanceof Me&&Sh(t,r)&&(t.text+=r.text,t.height=Math.max(t.height,r.height),t.depth=Math.max(t.depth,r.depth),t.italic=r.italic,a.splice(e+1,1),e--)}return a},Pr=function(e){for(var t=0,r=0,n=0,s=0;s<e.children.length;s++){var o=e.children[s];o.height>t&&(t=o.height),o.depth>r&&(r=o.depth),o.maxFontSize>n&&(n=o.maxFontSize)}e.height=t,e.depth=r,e.maxFontSize=n},T=function(e,t,r,n){var s=new It(e,t,r,n);return Pr(s),s},lt=(a,e,t,r)=>new It(a,e,t,r),Et=function(e,t,r){var n=T([e],[],t);return n.height=Math.max(r||t.fontMetrics().defaultRuleThickness,t.minRuleThickness),n.style.borderBottomWidth=E(n.height),n.maxFontSize=1,n},Ah=function(e,t,r,n){var s=new ba(e,t,r,n);return Pr(s),s},tt=function(e){var t=new $t(e);return Pr(t),t},Dt=function(e,t){return e instanceof $t?T([],[e],t):e},Th=function(e){if(e.positionType==="individualShift"){for(var t=e.children,r=[t[0]],n=-t[0].shift-t[0].elem.depth,s=n,o=1;o<t.length;o++){var h=-t[o].shift-s-t[o].elem.depth,c=h-(t[o-1].elem.height+t[o-1].elem.depth);s=s+h,r.push({type:"kern",size:c}),r.push(t[o])}return{children:r,depth:n}}var m;if(e.positionType==="top"){for(var p=e.positionData,f=0;f<e.children.length;f++){var x=e.children[f];p-=x.type==="kern"?x.size:x.elem.height+x.elem.depth}m=p}else if(e.positionType==="bottom")m=-e.positionData;else{var b=e.children[0];if(b.type!=="elem")throw new Error('First child must have type "elem".');if(e.positionType==="shift")m=-b.elem.depth-e.positionData;else if(e.positionType==="firstBaseline")m=-b.elem.depth;else throw new Error("Invalid positionType "+e.positionType+".")}return{children:e.children,depth:m}},X=function(e,t){for(var r=Th(e),n=r.children,s=r.depth,o=0,h=0;h<n.length;h++){var c=n[h];if(c.type==="elem"){var m=c.elem;o=Math.max(o,m.maxFontSize,m.height)}}o+=2;var p=T(["pstrut"],[]);p.style.height=E(o);for(var f=[],x=s,b=s,y=s,k=0;k<n.length;k++){var S=n[k];if(S.type==="kern")y+=S.size;else{var D=S.elem,M=S.wrapperClasses||[],C=S.wrapperStyle||{},B=T(M,[p,D],void 0,C);B.style.top=E(-o-y-D.depth),S.marginLeft&&(B.style.marginLeft=S.marginLeft),S.marginRight&&(B.style.marginRight=S.marginRight),f.push(B),y+=D.height+D.depth}x=Math.min(x,y),b=Math.max(b,y)}var P=T(["vlist"],f);P.style.height=E(b);var L;if(x<0){var N=T([],[]),H=T(["vlist"],[N]);H.style.height=E(-x);var W=T(["vlist-s"],[new Me("​")]);L=[T(["vlist-r"],[P,W]),T(["vlist-r"],[H])]}else L=[T(["vlist-r"],[P])];var Z=T(["vlist-t"],L);return L.length===2&&Z.classes.push("vlist-t2"),Z.height=b,Z.depth=-x,Z},zs=(a,e)=>{var t=T(["mspace"],[],e),r=re(a,e);return t.style.marginRight=E(r),t},na=(a,e,t)=>{var r,n;switch(a){case"amsrm":r="AMS";break;case"textrm":r="Main";break;case"textsf":r="SansSerif";break;case"texttt":r="Typewriter";break;default:r=a}return e==="textbf"&&t==="textit"?n="BoldItalic":e==="textbf"?n="Bold":t==="textit"?n="Italic":n="Regular",r+"-"+n},lr={mathbf:{variant:"bold",fontName:"Main-Bold"},mathrm:{variant:"normal",fontName:"Main-Regular"},textit:{variant:"italic",fontName:"Main-Italic"},mathit:{variant:"italic",fontName:"Main-Italic"},mathnormal:{variant:"italic",fontName:"Math-Italic"},mathsfit:{variant:"sans-serif-italic",fontName:"SansSerif-Italic"},mathbb:{variant:"double-struck",fontName:"AMS-Regular"},mathcal:{variant:"script",fontName:"Caligraphic-Regular"},mathfrak:{variant:"fraktur",fontName:"Fraktur-Regular"},mathscr:{variant:"script",fontName:"Script-Regular"},mathsf:{variant:"sans-serif",fontName:"SansSerif-Regular"},mathtt:{variant:"monospace",fontName:"Typewriter-Regular"}},Es={vec:["vec",.471,.714],oiintSize1:["oiintSize1",.957,.499],oiintSize2:["oiintSize2",1.472,.659],oiiintSize1:["oiiintSize1",1.304,.499],oiiintSize2:["oiiintSize2",1.98,.659]},Ds=function(e,t){var r=Es[e],n=r[0],s=r[1],o=r[2],h=new ot(n),c=new Qe([h],{width:E(s),height:E(o),style:"width:"+E(s),viewBox:"0 0 "+1e3*s+" "+1e3*o,preserveAspectRatio:"xMinYMin"}),m=lt(["katex-overlay"],[c],t);return m.height=o,m.style.height=E(o),m.style.width=E(s),m},ae={number:3,unit:"mu"},pt={number:4,unit:"mu"},Ze={number:5,unit:"mu"},Mh={mord:{mop:ae,mbin:pt,mrel:Ze,minner:ae},mop:{mord:ae,mop:ae,mrel:Ze,minner:ae},mbin:{mord:pt,mop:pt,mopen:pt,minner:pt},mrel:{mord:Ze,mop:Ze,mopen:Ze,minner:Ze},mopen:{},mclose:{mop:ae,mbin:pt,mrel:Ze,minner:ae},mpunct:{mord:ae,mop:ae,mrel:Ze,mopen:ae,mclose:ae,mpunct:ae,minner:ae},minner:{mord:ae,mop:ae,mbin:pt,mrel:Ze,mopen:ae,mpunct:ae,minner:ae}},_h={mord:{mop:ae},mop:{mord:ae,mop:ae},mbin:{},mrel:{},mopen:{},mclose:{mop:ae},mpunct:{},minner:{mop:ae}},Cs={},Nt={},Gt={};function R(a){for(var e=a.type,t=a.names,r=a.htmlBuilder,n=a.mathmlBuilder,s=0;s<t.length;++s)Cs[t[s]]=a;e&&(r&&(Nt[e]=r),n&&(Gt[e]=n))}function kt(a){var e=a.type,t=a.htmlBuilder,r=a.mathmlBuilder;t&&(Nt[e]=t),r&&(Gt[e]=r)}var Ht=function(e){return e.type==="ordgroup"&&e.body.length===1?e.body[0]:e},ie=function(e){return e.type==="ordgroup"?e.body:[e]},zh=new Set(["leftmost","mbin","mopen","mrel","mop","mpunct"]),Eh=new Set(["rightmost","mrel","mclose","mpunct"]),Dh={display:j.DISPLAY,text:j.TEXT,script:j.SCRIPT,scriptscript:j.SCRIPTSCRIPT},Ch={mord:"mord",mop:"mop",mbin:"mbin",mrel:"mrel",mopen:"mopen",mclose:"mclose",mpunct:"mpunct",minner:"minner"},ue=function(e,t,r,n){n===void 0&&(n=[null,null]);for(var s=[],o=0;o<e.length;o++){var h=V(e[o],t);if(h instanceof $t){var c=h.children;s.push(...c)}else s.push(h)}if(_s(s),!r)return s;var m=t;if(e.length===1){var p=e[0];p.type==="sizing"?m=t.havingSize(p.size):p.type==="styling"&&(m=t.havingStyle(Dh[p.style]))}var f=T([n[0]||"leftmost"],[],t),x=T([n[1]||"rightmost"],[],t),b=r==="root";return hr(s,(y,k)=>{var S=k.classes[0],D=y.classes[0];S==="mbin"&&Eh.has(D)?k.classes[0]="mord":D==="mbin"&&zh.has(S)&&(y.classes[0]="mord")},{node:f},x,b),hr(s,(y,k)=>{var S,D,M=dr(k),C=dr(y),B=M&&C?y.hasClass("mtight")?(S=_h[M])==null?void 0:S[C]:(D=Mh[M])==null?void 0:D[C]:null;if(B)return zs(B,m)},{node:f},x,b),s},hr=function(e,t,r,n,s){n&&e.push(n);for(var o=0;o<e.length;o++){var h=e[o],c=Rs(h);if(c){hr(c.children,t,r,null,s);continue}var m=!h.hasClass("mspace");if(m){var p=t(h,r.node);p&&(r.insertAfter?r.insertAfter(p):(e.unshift(p),o++))}m?r.node=h:s&&h.hasClass("katex-newline")&&(r.node=T(["leftmost"])),r.insertAfter=(f=>x=>{e.splice(f+1,0,x),o++})(o)}n&&e.pop()},Rs=function(e){return e instanceof $t||e instanceof ba||e instanceof It&&e.hasClass("enclosing")?e:null},cr=function(e,t){var r=Rs(e);if(r){var n=r.children;if(n.length){if(t==="right")return cr(n[n.length-1],"right");if(t==="left")return cr(n[0],"left")}}return e},dr=function(e,t){if(!e)return null;t&&(e=cr(e,t));var r=e.classes[0];return Ch[r]||null},Wt=function(e,t){var r=["nulldelimiter"].concat(e.baseSizingClasses());return T(t.concat(r))},V=function(e,t,r){if(!e)return T();if(Nt[e.type]){var n=Nt[e.type](e,t);if(r&&t.size!==r.size){n=T(t.sizingClasses(r),[n],t);var s=t.sizeMultiplier/r.sizeMultiplier;n.height*=s,n.depth*=s}return n}else throw new _("Got group of unknown type: '"+e.type+"'")};function sa(a,e){var t=T(["katex-base"],a,e),r=T(["katex-strut"]);return r.style.height=E(t.height+t.depth),t.depth&&(r.style.verticalAlign=E(-t.depth)),t.children.unshift(r),t}function ur(a,e){var t=null;a.length===1&&a[0].type==="tag"&&(t=a[0].tag,a=a[0].body);var r=ue(a,e,"root"),n;r.length===2&&r[1].hasClass("katex-tag")&&(n=r.pop());for(var s=[],o=[],h=0;h<r.length;h++)if(o.push(r[h]),r[h].hasClass("mbin")||r[h].hasClass("mrel")||r[h].hasClass("allowbreak")){for(var c=!1;h<r.length-1&&r[h+1].hasClass("mspace")&&!r[h+1].hasClass("katex-newline");)h++,o.push(r[h]),r[h].hasClass("nobreak")&&(c=!0);c||(s.push(sa(o,e)),o=[])}else r[h].hasClass("katex-newline")&&(o.pop(),o.length>0&&(s.push(sa(o,e)),o=[]),s.push(r[h]));o.length>0&&s.push(sa(o,e));var m;t?(m=sa(ue(t,e,!0),e),m.classes=["katex-tag"],s.push(m)):n&&s.push(n);var p=T(["katex-html"],s);if(p.setAttribute("aria-hidden","true"),m){var f=m.children[0];f.style.height=E(p.height+p.depth),p.depth&&(f.style.verticalAlign=E(-p.depth))}return p}function $s(a){return new $t(a)}class z{constructor(e,t,r){this.type=void 0,this.attributes=void 0,this.children=void 0,this.classes=void 0,this.type=e,this.attributes={},this.children=t||[],this.classes=r||[]}setAttribute(e,t){this.attributes[e]=t}getAttribute(e){return this.attributes[e]}toNode(){var e=document.createElementNS("http://www.w3.org/1998/Math/MathML",this.type);for(var t of Object.entries(this.attributes)){var r=t[0],n=t[1];e.setAttribute(r,n)}this.classes.length>0&&(e.className=it(this.classes));for(var s=0;s<this.children.length;s++)if(this.children[s]instanceof oe&&this.children[s+1]instanceof oe){for(var o=this.children[s].toText()+this.children[++s].toText();this.children[s+1]instanceof oe;)o+=this.children[++s].toText();e.appendChild(new oe(o).toNode())}else e.appendChild(this.children[s].toNode());return e}toMarkup(){var e="<"+this.type;for(var t of Object.entries(this.attributes)){var r=t[0],n=t[1];e+=" "+r+'="',e+=pe(n),e+='"'}this.classes.length>0&&(e+=' class ="'+pe(it(this.classes))+'"'),e+=">";for(var s=0;s<this.children.length;s++)e+=this.children[s].toMarkup();return e+="</"+this.type+">",e}toText(){return this.children.map(e=>e.toText()).join("")}}class oe{constructor(e){this.text=void 0,this.text=e}toNode(){return document.createTextNode(this.text)}toMarkup(){return pe(this.toText())}toText(){return this.text}}class Is{constructor(e){this.width=void 0,this.character=void 0,this.width=e,e>=.05555&&e<=.05556?this.character=" ":e>=.1666&&e<=.1667?this.character=" ":e>=.2222&&e<=.2223?this.character=" ":e>=.2777&&e<=.2778?this.character="  ":e>=-.05556&&e<=-.05555?this.character=" ⁣":e>=-.1667&&e<=-.1666?this.character=" ⁣":e>=-.2223&&e<=-.2222?this.character=" ⁣":e>=-.2778&&e<=-.2777?this.character=" ⁣":this.character=null}toNode(){if(this.character)return document.createTextNode(this.character);var e=document.createElementNS("http://www.w3.org/1998/Math/MathML","mspace");return e.setAttribute("width",E(this.width)),e}toMarkup(){return this.character?"<mtext>"+this.character+"</mtext>":'<mspace width="'+E(this.width)+'"/>'}toText(){return this.character?this.character:" "}}var Rh=new Set(["\\imath","\\jmath"]),$h=new Set(["mrow","mtable"]),$e=function(e,t,r){var n,s;return ee[t][e]&&ee[t][e].replace&&e.charCodeAt(0)!==55349&&!(Object.prototype.hasOwnProperty.call(Ms,e)&&((r==null||(n=r.fontFamily)==null?void 0:n.slice(4,6))==="tt"||(r==null||(s=r.font)==null?void 0:s.slice(4,6))==="tt"))&&(e=ee[t][e].replace),new oe(e)},Br=function(e){return e.length===1?e[0]:new z("mrow",e)},Ih={mathit:"italic",boldsymbol:a=>a.type==="textord"?"bold":"bold-italic",mathbf:"bold",mathbb:"double-struck",mathsfit:"sans-serif-italic",mathfrak:"fraktur",mathscr:"script",mathcal:"script",mathsf:"sans-serif",mathtt:"monospace"},qr=(a,e)=>{if(a.mode==="text"){if(e.fontFamily==="texttt")return"monospace";if(e.fontFamily==="textsf")return e.fontShape==="textit"&&e.fontWeight==="textbf"?"sans-serif-bold-italic":e.fontShape==="textit"?"sans-serif-italic":e.fontWeight==="textbf"?"bold-sans-serif":"sans-serif";if(e.fontShape==="textit"&&e.fontWeight==="textbf")return"bold-italic";if(e.fontShape==="textit")return"italic";if(e.fontWeight==="textbf")return"bold"}var t=e.font;if(!t||t==="mathnormal")return null;var r=a.mode,n=Ih[t];if(n)return typeof n=="function"?n(a):n;var s=a.text;if(Rh.has(s))return null;if(ee[r][s]){var o=ee[r][s].replace;o&&(s=o)}var h=lr[t].fontName;return $r(s,h,r)?lr[t].variant:null};function Oa(a){if(!a)return!1;if(a.type==="mi"&&a.children.length===1){var e=a.children[0];return e instanceof oe&&e.text==="."}else if(a.type==="mo"&&a.children.length===1&&a.getAttribute("separator")==="true"&&a.getAttribute("lspace")==="0em"&&a.getAttribute("rspace")==="0em"){var t=a.children[0];return t instanceof oe&&t.text===","}else return!1}var ze=function(e,t,r){if(e.length===1){var n=Y(e[0],t);return r&&n instanceof z&&n.type==="mo"&&(n.setAttribute("lspace","0em"),n.setAttribute("rspace","0em")),[n]}for(var s=[],o,h=0;h<e.length;h++){var c=Y(e[h],t);if(c instanceof z&&o instanceof z){if(c.type==="mtext"&&o.type==="mtext"&&c.getAttribute("mathvariant")===o.getAttribute("mathvariant")){o.children.push(...c.children);continue}else if(c.type==="mn"&&o.type==="mn"){o.children.push(...c.children);continue}else if(Oa(c)&&o.type==="mn"){o.children.push(...c.children);continue}else if(c.type==="mn"&&Oa(o))c.children=[...o.children,...c.children],s.pop();else if((c.type==="msup"||c.type==="msub")&&c.children.length>=1&&(o.type==="mn"||Oa(o))){var m=c.children[0];m instanceof z&&m.type==="mn"&&(m.children=[...o.children,...m.children],s.pop())}else if(o.type==="mi"&&o.children.length===1){var p=o.children[0];if(p instanceof oe&&p.text==="̸"&&(c.type==="mo"||c.type==="mi"||c.type==="mn")){var f=c.children[0];f instanceof oe&&f.text.length>0&&(f.text=f.text.slice(0,1)+"̸"+f.text.slice(1),s.pop())}}}s.push(c),o=c}return s},ht=function(e,t,r){return Br(ze(e,t,r))},Y=function(e,t){if(!e)return new z("mrow");if(Gt[e.type])return Gt[e.type](e,t);throw new _("Got group of unknown type: '"+e.type+"'")};function En(a,e,t,r,n){var s=ze(a,t),o;s.length===1&&s[0]instanceof z&&$h.has(s[0].type)?o=s[0]:o=new z("mrow",s);var h=new z("annotation",[new oe(e)]);h.setAttribute("encoding","application/x-tex");var c=new z("semantics",[o,h]),m=new z("math",[c]);m.setAttribute("xmlns","http://www.w3.org/1998/Math/MathML"),r&&m.setAttribute("display","block");var p=n?"katex":"katex-mathml";return T([p],[m])}var Ph=[[1,1,1],[2,1,1],[3,1,1],[4,2,1],[5,2,1],[6,3,1],[7,4,2],[8,6,3],[9,7,6],[10,8,7],[11,10,9]],Dn=[.5,.6,.7,.8,.9,1,1.2,1.44,1.728,2.074,2.488],Cn=function(e,t){return t.size<2?e:Ph[e-1][t.size-1]};class Ke{constructor(e){this.style=void 0,this.color=void 0,this.size=void 0,this.textSize=void 0,this.phantom=void 0,this.font=void 0,this.fontFamily=void 0,this.fontWeight=void 0,this.fontShape=void 0,this.sizeMultiplier=void 0,this.maxSize=void 0,this.minRuleThickness=void 0,this._fontMetrics=void 0,this.style=e.style,this.color=e.color,this.size=e.size||Ke.BASESIZE,this.textSize=e.textSize||this.size,this.phantom=!!e.phantom,this.font=e.font||"",this.fontFamily=e.fontFamily||"",this.fontWeight=e.fontWeight||"",this.fontShape=e.fontShape||"",this.sizeMultiplier=Dn[this.size-1],this.maxSize=e.maxSize,this.minRuleThickness=e.minRuleThickness,this._fontMetrics=void 0}extend(e){var t={style:this.style,size:this.size,textSize:this.textSize,color:this.color,phantom:this.phantom,font:this.font,fontFamily:this.fontFamily,fontWeight:this.fontWeight,fontShape:this.fontShape,maxSize:this.maxSize,minRuleThickness:this.minRuleThickness};return Object.assign(t,e),new Ke(t)}havingStyle(e){return this.style===e?this:this.extend({style:e,size:Cn(this.textSize,e)})}havingCrampedStyle(){return this.havingStyle(this.style.cramp())}havingSize(e){return this.size===e&&this.textSize===e?this:this.extend({style:this.style.text(),size:e,textSize:e,sizeMultiplier:Dn[e-1]})}havingBaseStyle(e){e=e||this.style.text();var t=Cn(Ke.BASESIZE,e);return this.size===t&&this.textSize===Ke.BASESIZE&&this.style===e?this:this.extend({style:e,size:t})}havingBaseSizing(){var e;switch(this.style.id){case 4:case 5:e=3;break;case 6:case 7:e=1;break;default:e=6}return this.extend({style:this.style.text(),size:e})}withColor(e){return this.extend({color:e})}withPhantom(){return this.extend({phantom:!0})}withFont(e){return this.extend({font:e})}withTextFontFamily(e){return this.extend({fontFamily:e,font:""})}withTextFontWeight(e){return this.extend({fontWeight:e,font:""})}withTextFontShape(e){return this.extend({fontShape:e,font:""})}sizingClasses(e){return e.size!==this.size?["katex-sizing","reset-size"+e.size,"size"+this.size]:[]}baseSizingClasses(){return this.size!==Ke.BASESIZE?["katex-sizing","reset-size"+this.size,"size"+Ke.BASESIZE]:[]}fontMetrics(){return this._fontMetrics||(this._fontMetrics=bh(this.size)),this._fontMetrics}getColor(){return this.phantom?"transparent":this.color}}Ke.BASESIZE=6;var Ps=function(e){return new Ke({style:e.displayMode?j.DISPLAY:j.TEXT,maxSize:e.maxSize,minRuleThickness:e.minRuleThickness})},Bs=function(e,t){if(t.displayMode){var r=["katex-display"];t.leqno&&r.push("leqno"),t.fleqn&&r.push("fleqn"),e=T(r,[e])}return e},Bh=function(e,t,r){var n=Ps(r),s;if(r.output==="mathml")return En(e,t,n,r.displayMode,!0);if(r.output==="html"){var o=ur(e,n);s=T(["katex"],[o])}else{var h=En(e,t,n,r.displayMode,!1),c=ur(e,n);s=T(["katex"],[h,c])}return Bs(s,r)},qh=function(e,t,r){var n=Ps(r),s=ur(e,n),o=T(["katex"],[s]);return Bs(o,r)},Oh={widehat:"^",widecheck:"ˇ",widetilde:"~",utilde:"~",overleftarrow:"←",underleftarrow:"←",xleftarrow:"←",overrightarrow:"→",underrightarrow:"→",xrightarrow:"→",underbrace:"⏟",overbrace:"⏞",underbracket:"⎵",overbracket:"⎴",overgroup:"⏠",undergroup:"⏡",overleftrightarrow:"↔",underleftrightarrow:"↔",xleftrightarrow:"↔",Overrightarrow:"⇒",xRightarrow:"⇒",overleftharpoon:"↼",xleftharpoonup:"↼",overrightharpoon:"⇀",xrightharpoonup:"⇀",xLeftarrow:"⇐",xLeftrightarrow:"⇔",xhookleftarrow:"↩",xhookrightarrow:"↪",xmapsto:"↦",xrightharpoondown:"⇁",xleftharpoondown:"↽",xrightleftharpoons:"⇌",xleftrightharpoons:"⇋",xtwoheadleftarrow:"↞",xtwoheadrightarrow:"↠",xlongequal:"=",xtofrom:"⇄",xrightleftarrows:"⇄",xrightequilibrium:"⇌",xleftequilibrium:"⇋","\\cdrightarrow":"→","\\cdleftarrow":"←","\\cdlongequal":"="},xa=function(e){var t=new z("mo",[new oe(Oh[e.replace(/^\\/,"")])]);return t.setAttribute("stretchy","true"),t},Lh={overrightarrow:[["rightarrow"],.888,522,"xMaxYMin"],overleftarrow:[["leftarrow"],.888,522,"xMinYMin"],underrightarrow:[["rightarrow"],.888,522,"xMaxYMin"],underleftarrow:[["leftarrow"],.888,522,"xMinYMin"],xrightarrow:[["rightarrow"],1.469,522,"xMaxYMin"],"\\cdrightarrow":[["rightarrow"],3,522,"xMaxYMin"],xleftarrow:[["leftarrow"],1.469,522,"xMinYMin"],"\\cdleftarrow":[["leftarrow"],3,522,"xMinYMin"],Overrightarrow:[["doublerightarrow"],.888,560,"xMaxYMin"],xRightarrow:[["doublerightarrow"],1.526,560,"xMaxYMin"],xLeftarrow:[["doubleleftarrow"],1.526,560,"xMinYMin"],overleftharpoon:[["leftharpoon"],.888,522,"xMinYMin"],xleftharpoonup:[["leftharpoon"],.888,522,"xMinYMin"],xleftharpoondown:[["leftharpoondown"],.888,522,"xMinYMin"],overrightharpoon:[["rightharpoon"],.888,522,"xMaxYMin"],xrightharpoonup:[["rightharpoon"],.888,522,"xMaxYMin"],xrightharpoondown:[["rightharpoondown"],.888,522,"xMaxYMin"],xlongequal:[["longequal"],.888,334,"xMinYMin"],"\\cdlongequal":[["longequal"],3,334,"xMinYMin"],xtwoheadleftarrow:[["twoheadleftarrow"],.888,334,"xMinYMin"],xtwoheadrightarrow:[["twoheadrightarrow"],.888,334,"xMaxYMin"],overleftrightarrow:[["leftarrow","rightarrow"],.888,522],overbrace:[["leftbrace","midbrace","rightbrace"],1.6,548],underbrace:[["leftbraceunder","midbraceunder","rightbraceunder"],1.6,548],underleftrightarrow:[["leftarrow","rightarrow"],.888,522],xleftrightarrow:[["leftarrow","rightarrow"],1.75,522],xLeftrightarrow:[["doubleleftarrow","doublerightarrow"],1.75,560],xrightleftharpoons:[["leftharpoondownplus","rightharpoonplus"],1.75,716],xleftrightharpoons:[["leftharpoonplus","rightharpoondownplus"],1.75,716],xhookleftarrow:[["leftarrow","righthook"],1.08,522],xhookrightarrow:[["lefthook","rightarrow"],1.08,522],overlinesegment:[["leftlinesegment","rightlinesegment"],.888,522],underlinesegment:[["leftlinesegment","rightlinesegment"],.888,522],overbracket:[["leftbracketover","rightbracketover"],1.6,440],underbracket:[["leftbracketunder","rightbracketunder"],1.6,410],overgroup:[["leftgroup","rightgroup"],.888,342],undergroup:[["leftgroupunder","rightgroupunder"],.888,342],xmapsto:[["leftmapsto","rightarrow"],1.5,522],xtofrom:[["leftToFrom","rightToFrom"],1.75,528],xrightleftarrows:[["baraboveleftarrow","rightarrowabovebar"],1.75,901],xrightequilibrium:[["baraboveshortleftharpoon","rightharpoonaboveshortbar"],1.75,716],xleftequilibrium:[["shortbaraboveleftharpoon","shortrightharpoonabovebar"],1.75,716]},Fh=new Set(["widehat","widecheck","widetilde","utilde"]),ka=function(e,t){function r(){var c=4e5,m=e.label.slice(1);if(Fh.has(m)&&"base"in e){var p=e.base.type==="ordgroup"?e.base.body.length:1,f,x,b;if(p>5)m==="widehat"||m==="widecheck"?(f=420,c=2364,b=.42,x=m+"4"):(f=312,c=2340,b=.34,x="tilde4");else{var y=[1,1,2,2,3,3][p];m==="widehat"||m==="widecheck"?(c=[0,1062,2364,2364,2364][y],f=[0,239,300,360,420][y],b=[0,.24,.3,.3,.36,.42][y],x=m+y):(c=[0,600,1033,2339,2340][y],f=[0,260,286,306,312][y],b=[0,.26,.286,.3,.306,.34][y],x="tilde"+y)}var k=new ot(x),S=new Qe([k],{width:"100%",height:E(b),viewBox:"0 0 "+c+" "+f,preserveAspectRatio:"none"});return{span:lt([],[S],t),minWidth:0,height:b}}else{var D=[],M=Lh[m];if(!M)throw new Error('No SVG data for "'+m+'".');var C=M[0],B=M[1],P=M[2],L=P/1e3,N=C.length,H,W;if(N===1){if(M.length!==4)throw new Error('Expected 4-tuple for single-path SVG data "'+m+'".');H=["hide-tail"],W=[M[3]]}else if(N===2)H=["halfarrow-left","halfarrow-right"],W=["xMinYMin","xMaxYMin"];else if(N===3)H=["brace-left","brace-center","brace-right"],W=["xMinYMin","xMidYMin","xMaxYMin"];else throw new Error(`Correct katexImagesData or update code here to support
                    `+N+" children.");for(var Z=0;Z<N;Z++){var he=new ot(C[Z]),se=new Qe([he],{width:"400em",height:E(L),viewBox:"0 0 "+c+" "+P,preserveAspectRatio:W[Z]+" slice"}),ye=lt([H[Z]],[se],t);if(N===1)return{span:ye,minWidth:B,height:L};ye.style.height=E(L),D.push(ye)}return{span:T(["katex-stretchy"],D,t),minWidth:B,height:L}}}var n=r(),s=n.span,o=n.minWidth,h=n.height;return s.height=h,s.style.height=E(h),o>0&&(s.style.minWidth=E(o)),s},jh=function(e,t,r,n,s){var o,h=e.height+e.depth+r+n;if(/fbox|color|angl/.test(t)){if(o=T(["katex-stretchy",t],[],s),t==="fbox"){var c=s.color&&s.getColor();c&&(o.style.borderColor=c)}}else{var m=[];/^[bx]cancel$/.test(t)&&m.push(new ar({x1:"0",y1:"0",x2:"100%",y2:"100%","stroke-width":"0.046em"})),/^x?cancel$/.test(t)&&m.push(new ar({x1:"0",y1:"100%",x2:"100%",y2:"0","stroke-width":"0.046em"}));var p=new Qe(m,{width:"100%",height:E(h)});o=lt([],[p],s)}return o.height=h,o.style.height=E(h),o},Nh=["bin","close","inner","open","punct","rel"],Gh=["accent-token","mathord","op-token","spacing","textord"],Hh=new Set(Nh),Wh=new Set(Gh);function Vh(a){return Hh.has(a)}function G(a,e){if(!a||a.type!==e)throw new Error("Expected node of type "+e+", but got "+(a?"node of type "+a.type:String(a)));return a}function Sa(a){var e=Aa(a);if(!e)throw new Error("Expected node of symbol group type, but got "+(a?"node of type "+a.type:String(a)));return e}function Aa(a){return a.type==="atom"||Wh.has(a.type)?a:null}function Or(a,e,t){var r="";for(var n of a.body)if(n.type==="textord")r+=n.text;else if(t&&n.type==="spacing"&&n.text===" ")r+=" ";else throw new _(e,a);return r}var qs=a=>{if(a instanceof Me)return a;if(gh(a)&&a.children.length===1)return qs(a.children[0])},Os=(a,e)=>{var t,r,n;a&&a.type==="supsub"?(r=G(a.base,"accent"),t=r.base,a.base=t,n=fh(V(a,e)),a.base=r):(r=G(a,"accent"),t=r.base);var s=V(t,e.havingCrampedStyle()),o=r.isShifty&&Je(t),h=0;if(o){var c,m;h=(c=(m=qs(s))==null?void 0:m.skew)!=null?c:0}var p=r.label==="\\c",f=p?s.height+s.depth:Math.min(s.height,e.fontMetrics().xHeight),x;if(r.isStretchy)x=ka(r,e),x=X({positionType:"firstBaseline",children:[{type:"elem",elem:s},{type:"elem",elem:x,wrapperClasses:["svg-align"],wrapperStyle:h>0?{width:"calc(100% - "+E(2*h)+")",marginLeft:E(2*h)}:void 0}]});else{var b,y;r.label==="\\vec"?(b=Ds("vec",e),y=Es.vec[1]):(b=ya({type:"textord",mode:r.mode,text:r.label},e),b=ph(b),b.italic=0,y=b.width,p&&(f+=b.depth)),x=T(["accent-body"],[b]);var k=r.label==="\\textcircled";k&&(x.classes.push("accent-full"),f=s.height);var S=h;k||(S-=y/2),x.style.left=E(S),r.label==="\\textcircled"&&(x.style.top=".2em"),x=X({positionType:"firstBaseline",children:[{type:"elem",elem:s},{type:"kern",size:-f},{type:"elem",elem:x}]})}var D=T(["mord","katex-accent"],[x],e);return n?(n.children[0]=D,n.height=Math.max(D.height,n.height),n.classes[0]="mord",n):D},Uh=(a,e)=>{var t=a.isStretchy?xa(a.label):new z("mo",[$e(a.label,a.mode)]),r=new z("mover",[Y(a.base,e),t]);return r.setAttribute("accent","true"),r},Xh=new RegExp(["\\acute","\\grave","\\ddot","\\tilde","\\bar","\\breve","\\check","\\hat","\\vec","\\dot","\\mathring"].map(a=>"\\"+a).join("|"));R({type:"accent",names:["\\acute","\\grave","\\ddot","\\tilde","\\bar","\\breve","\\check","\\hat","\\vec","\\dot","\\mathring","\\widecheck","\\widehat","\\widetilde","\\overrightarrow","\\overleftarrow","\\Overrightarrow","\\overleftrightarrow","\\overgroup","\\overlinesegment","\\overleftharpoon","\\overrightharpoon"],numArgs:1,handler:(a,e)=>{var t=Ht(e[0]),r=!Xh.test(a.funcName),n=!r||a.funcName==="\\widehat"||a.funcName==="\\widetilde"||a.funcName==="\\widecheck";return{type:"accent",mode:a.parser.mode,label:a.funcName,isStretchy:r,isShifty:n,base:t}},htmlBuilder:Os,mathmlBuilder:Uh});R({type:"accent",names:["\\'","\\`","\\^","\\~","\\=","\\u","\\.",'\\"',"\\c","\\r","\\H","\\v","\\textcircled"],numArgs:1,allowedInText:!0,allowedInMath:!0,argTypes:["primitive"],handler:(a,e)=>{var t=e[0],r=a.parser.mode;return r==="math"&&(a.parser.settings.reportNonstrict("mathVsTextAccents","LaTeX's accent "+a.funcName+" works only in text mode"),r="text"),{type:"accent",mode:r,label:a.funcName,isStretchy:!1,isShifty:!0,base:t}}});R({type:"accentUnder",names:["\\underleftarrow","\\underrightarrow","\\underleftrightarrow","\\undergroup","\\underlinesegment","\\utilde"],numArgs:1,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=e[0];return{type:"accentUnder",mode:t.mode,label:r,base:n}},htmlBuilder:(a,e)=>{var t=V(a.base,e),r=ka(a,e),n=a.label==="\\utilde"?.12:0,s=X({positionType:"top",positionData:t.height,children:[{type:"elem",elem:r,wrapperClasses:["svg-align"]},{type:"kern",size:n},{type:"elem",elem:t}]});return T(["mord","accentunder"],[s],e)},mathmlBuilder:(a,e)=>{var t=xa(a.label),r=new z("munder",[Y(a.base,e),t]);return r.setAttribute("accentunder","true"),r}});var ia=a=>{var e=new z("mpadded",a?[a]:[]);return e.setAttribute("width","+0.6em"),e.setAttribute("lspace","0.3em"),e};R({type:"xArrow",names:["\\xleftarrow","\\xrightarrow","\\xLeftarrow","\\xRightarrow","\\xleftrightarrow","\\xLeftrightarrow","\\xhookleftarrow","\\xhookrightarrow","\\xmapsto","\\xrightharpoondown","\\xrightharpoonup","\\xleftharpoondown","\\xleftharpoonup","\\xrightleftharpoons","\\xleftrightharpoons","\\xlongequal","\\xtwoheadrightarrow","\\xtwoheadleftarrow","\\xtofrom","\\xrightleftarrows","\\xrightequilibrium","\\xleftequilibrium","\\\\cdrightarrow","\\\\cdleftarrow","\\\\cdlongequal"],numArgs:1,numOptionalArgs:1,handler(a,e,t){var r=a.parser,n=a.funcName;return{type:"xArrow",mode:r.mode,label:n,body:e[0],below:t[0]}},htmlBuilder(a,e){var t=e.style,r=e.havingStyle(t.sup()),n=Dt(V(a.body,r,e),e),s=a.label.slice(0,2)==="\\x"?"x":"cd";n.classes.push(s+"-arrow-pad");var o;a.below&&(r=e.havingStyle(t.sub()),o=Dt(V(a.below,r,e),e),o.classes.push(s+"-arrow-pad"));var h=ka(a,e),c=-e.fontMetrics().axisHeight+.5*h.height,m=-e.fontMetrics().axisHeight-.5*h.height-.111;(n.depth>.25||a.label==="\\xleftequilibrium")&&(m-=n.depth);var p;if(o){var f=-e.fontMetrics().axisHeight+o.height+.5*h.height+.111;p=X({positionType:"individualShift",children:[{type:"elem",elem:n,shift:m},{type:"elem",elem:h,shift:c,wrapperClasses:["svg-align"]},{type:"elem",elem:o,shift:f}]})}else p=X({positionType:"individualShift",children:[{type:"elem",elem:n,shift:m},{type:"elem",elem:h,shift:c,wrapperClasses:["svg-align"]}]});return T(["mrel","x-arrow"],[p],e)},mathmlBuilder(a,e){var t=xa(a.label);t.setAttribute("minsize",a.label.charAt(0)==="x"?"1.75em":"3.0em");var r;if(a.body){var n=ia(Y(a.body,e));if(a.below){var s=ia(Y(a.below,e));r=new z("munderover",[t,s,n])}else r=new z("mover",[t,n])}else if(a.below){var o=ia(Y(a.below,e));r=new z("munder",[t,o])}else r=ia(),r=new z("mover",[t,r]);return r}});function Zh(a,e){var t=ue(a.body,e,!0);return T([a.mclass],t,e)}function Kh(a,e){var t,r=ze(a.body,e);return a.mclass==="minner"?t=new z("mpadded",r):a.mclass==="mord"?a.isCharacterBox?(t=r[0],t.type="mi"):t=new z("mi",r):(a.isCharacterBox?(t=r[0],t.type="mo"):t=new z("mo",r),a.mclass==="mbin"?(t.attributes.lspace="0.22em",t.attributes.rspace="0.22em"):a.mclass==="mpunct"?(t.attributes.lspace="0em",t.attributes.rspace="0.17em"):(a.mclass==="mopen"||a.mclass==="mclose")&&(t.attributes.lspace="0em",t.attributes.rspace="0em")),t}R({type:"mclass",names:["\\mathord","\\mathbin","\\mathrel","\\mathopen","\\mathclose","\\mathpunct","\\mathinner"],numArgs:1,primitive:!0,handler(a,e){var t=a.parser,r=a.funcName,n=e[0];return{type:"mclass",mode:t.mode,mclass:"m"+r.slice(5),body:ie(n),isCharacterBox:Je(n)}},htmlBuilder:Zh,mathmlBuilder:Kh});var Ta=a=>{var e=a.type==="ordgroup"&&a.body.length?a.body[0]:a;return e.type==="atom"&&(e.family==="bin"||e.family==="rel")?"m"+e.family:"mord"};R({type:"mclass",names:["\\@binrel"],numArgs:2,handler(a,e){var t=a.parser;return{type:"mclass",mode:t.mode,mclass:Ta(e[0]),body:ie(e[1]),isCharacterBox:Je(e[1])}}});R({type:"mclass",names:["\\stackrel","\\overset","\\underset"],numArgs:2,handler(a,e){var t=a.parser,r=a.funcName,n=e[1],s=e[0],o;r!=="\\stackrel"?o=Ta(n):o="mrel";var h={type:"op",mode:n.mode,limits:!0,alwaysHandleSupSub:!0,parentIsSupSub:!1,symbol:!1,suppressBaseShift:r!=="\\stackrel",body:ie(n)},c=r==="\\underset"?{type:"supsub",mode:s.mode,base:h,sub:s}:{type:"supsub",mode:s.mode,base:h,sup:s};return{type:"mclass",mode:t.mode,mclass:o,body:[c],isCharacterBox:Je(c)}}});R({type:"pmb",names:["\\pmb"],numArgs:1,allowedInText:!0,handler(a,e){var t=a.parser;return{type:"pmb",mode:t.mode,mclass:Ta(e[0]),body:ie(e[0])}},htmlBuilder(a,e){var t=ue(a.body,e,!0),r=T([a.mclass],t,e);return r.style.textShadow="0.02em 0.01em 0.04px",r},mathmlBuilder(a,e){var t=ze(a.body,e),r=new z("mstyle",t);return r.setAttribute("style","text-shadow: 0.02em 0.01em 0.04px"),r}});var Yh={">":"\\\\cdrightarrow","<":"\\\\cdleftarrow","=":"\\\\cdlongequal",A:"\\uparrow",V:"\\downarrow","|":"\\Vert",".":"no arrow"},Rn=()=>({type:"styling",body:[],mode:"math",style:"display",resetFont:!0}),$n=a=>a.type==="textord"&&a.text==="@",Qh=(a,e)=>(a.type==="mathord"||a.type==="atom")&&a.text===e;function Jh(a,e,t){var r=Yh[a];switch(r){case"\\\\cdrightarrow":case"\\\\cdleftarrow":return t.callFunction(r,[e[0]],[e[1]]);case"\\uparrow":case"\\downarrow":{var n=t.callFunction("\\\\cdleft",[e[0]],[]),s={type:"atom",text:r,mode:"math",family:"rel"},o=t.callFunction("\\Big",[s],[]),h=t.callFunction("\\\\cdright",[e[1]],[]),c={type:"ordgroup",mode:"math",body:[n,o,h]};return t.callFunction("\\\\cdparent",[c],[])}case"\\\\cdlongequal":return t.callFunction("\\\\cdlongequal",[],[]);case"\\Vert":{var m={type:"textord",text:"\\Vert",mode:"math"};return t.callFunction("\\Big",[m],[])}default:return{type:"textord",text:" ",mode:"math"}}}function ec(a){var e=[];for(a.gullet.beginGroup(),a.gullet.macros.set("\\cr","\\\\\\relax"),a.gullet.beginGroup();;){e.push(a.parseExpression(!1,"\\\\")),a.gullet.endGroup(),a.gullet.beginGroup();var t=a.fetch().text;if(t==="&"||t==="\\\\")a.consume();else if(t==="\\end"){e[e.length-1].length===0&&e.pop();break}else throw new _("Expected \\\\ or \\cr or \\end",a.nextToken)}for(var r=[],n=[r],s=0;s<e.length;s++){for(var o=e[s],h=Rn(),c=0;c<o.length;c++)if(!$n(o[c]))h.body.push(o[c]);else{r.push(h),c+=1;var m=Sa(o[c]).text,p=new Array(2);if(p[0]={type:"ordgroup",mode:"math",body:[]},p[1]={type:"ordgroup",mode:"math",body:[]},!"=|.".includes(m))if("<>AV".includes(m))for(var f=0;f<2;f++){for(var x=!0,b=c+1;b<o.length;b++){if(Qh(o[b],m)){x=!1,c=b;break}if($n(o[b]))throw new _("Missing a "+m+" character to complete a CD arrow.",o[b]);p[f].body.push(o[b])}if(x)throw new _("Missing a "+m+" character to complete a CD arrow.",o[c])}else throw new _('Expected one of "<>AV=|." after @',o[c]);var y=Jh(m,p,a),k={type:"styling",body:[y],mode:"math",style:"display",resetFont:!0};r.push(k),h=Rn()}s%2===0?r.push(h):r.shift(),r=[],n.push(r)}a.gullet.endGroup(),a.gullet.endGroup();var S=new Array(n[0].length).fill({type:"align",align:"c",pregap:.25,postgap:.25});return{type:"array",mode:"math",body:n,arraystretch:1,addJot:!0,rowGaps:[null],cols:S,colSeparationType:"CD",hLinesBeforeRow:new Array(n.length+1).fill([])}}R({type:"cdlabel",names:["\\\\cdleft","\\\\cdright"],numArgs:1,handler(a,e){var t=a.parser,r=a.funcName;return{type:"cdlabel",mode:t.mode,side:r.slice(4),label:e[0]}},htmlBuilder(a,e){var t=e.havingStyle(e.style.sup()),r=Dt(V(a.label,t,e),e);return r.classes.push("cd-label-"+a.side),r.style.bottom=E(.8-r.depth),r.height=0,r.depth=0,r},mathmlBuilder(a,e){var t=new z("mrow",[Y(a.label,e)]);return t=new z("mpadded",[t]),t.setAttribute("width","0"),a.side==="left"&&t.setAttribute("lspace","-1width"),t.setAttribute("voffset","0.7em"),t=new z("mstyle",[t]),t.setAttribute("displaystyle","false"),t.setAttribute("scriptlevel","1"),t}});R({type:"cdlabelparent",names:["\\\\cdparent"],numArgs:1,handler(a,e){var t=a.parser;return{type:"cdlabelparent",mode:t.mode,fragment:e[0]}},htmlBuilder(a,e){var t=Dt(V(a.fragment,e),e);return t.classes.push("cd-vert-arrow"),t},mathmlBuilder(a,e){return new z("mrow",[Y(a.fragment,e)])}});R({type:"textord",names:["\\@char"],numArgs:1,allowedInText:!0,handler(a,e){var t=a.parser,r=G(e[0],"ordgroup"),n=Or(r,"\\@char has non-numeric argument"),s=parseInt(n),o;if(isNaN(s))throw new _("\\@char has non-numeric argument "+n);if(s<0||s>1114111)throw new _("\\@char with invalid code point "+n);return s<=65535?o=String.fromCharCode(s):(s-=65536,o=String.fromCharCode((s>>10)+55296,(s&1023)+56320)),{type:"textord",mode:t.mode,text:o}}});var tc=(a,e)=>{var t=ue(a.body,e.withColor(a.color),!1);return tt(t)},ac=(a,e)=>{var t=ze(a.body,e.withColor(a.color)),r=new z("mstyle",t);return r.setAttribute("mathcolor",a.color),r};R({type:"color",names:["\\textcolor"],numArgs:2,allowedInText:!0,argTypes:["color","original"],handler(a,e){var t=a.parser,r=G(e[0],"color-token").color,n=e[1];return{type:"color",mode:t.mode,color:r,body:ie(n)}},htmlBuilder:tc,mathmlBuilder:ac});R({type:"color",names:["\\color"],numArgs:1,allowedInText:!0,argTypes:["color"],handler(a,e){var t=a.parser,r=a.breakOnTokenText,n=G(e[0],"color-token").color;t.gullet.macros.set("\\current@color",n);var s=t.parseExpression(!0,r);return{type:"color",mode:t.mode,color:n,body:s}}});R({type:"cr",names:["\\\\"],numArgs:0,numOptionalArgs:0,allowedInText:!0,handler(a,e,t){var r=a.parser,n=r.gullet.future().text==="["?r.parseSizeGroup(!0):null,s=!r.settings.displayMode||!r.settings.useStrictBehavior("newLineInDisplayMode","In LaTeX, \\\\ or \\newline does nothing in display mode");return{type:"cr",mode:r.mode,newLine:s,size:n&&G(n,"size").value}},htmlBuilder(a,e){var t=T(["mspace"],[],e);return a.newLine&&(t.classes.push("katex-newline"),a.size&&(t.style.marginTop=E(re(a.size,e)))),t},mathmlBuilder(a,e){var t=new z("mspace");return a.newLine&&(t.setAttribute("linebreak","newline"),a.size&&t.setAttribute("height",E(re(a.size,e)))),t}});var mr={"\\global":"\\global","\\long":"\\\\globallong","\\\\globallong":"\\\\globallong","\\def":"\\gdef","\\gdef":"\\gdef","\\edef":"\\xdef","\\xdef":"\\xdef","\\let":"\\\\globallet","\\futurelet":"\\\\globalfuture"},Ls=a=>{var e=a.text;if(/^(?:[\\{}$&#^_]|EOF)$/.test(e))throw new _("Expected a control sequence",a);return e},rc=a=>{var e=a.gullet.popToken();return e.text==="="&&(e=a.gullet.popToken(),e.text===" "&&(e=a.gullet.popToken())),e},Fs=(a,e,t,r)=>{var n=a.gullet.macros.get(t.text);n==null&&(t.noexpand=!0,n={tokens:[t],numArgs:0,unexpandable:!a.gullet.isExpandable(t.text)}),a.gullet.macros.set(e,n,r)};R({type:"internal",names:["\\global","\\long","\\\\globallong"],numArgs:0,allowedInText:!0,handler(a){var e=a.parser,t=a.funcName;e.consumeSpaces();var r=e.fetch();if(mr[r.text])return(t==="\\global"||t==="\\\\globallong")&&(r.text=mr[r.text]),G(e.parseFunction(),"internal");throw new _("Invalid token after macro prefix",r)}});R({type:"internal",names:["\\def","\\gdef","\\edef","\\xdef"],numArgs:0,allowedInText:!0,primitive:!0,handler(a){var e=a.parser,t=a.funcName,r=e.gullet.popToken(),n=r.text;if(/^(?:[\\{}$&#^_]|EOF)$/.test(n))throw new _("Expected a control sequence",r);for(var s=0,o,h=[[]];e.gullet.future().text!=="{";)if(r=e.gullet.popToken(),r.text==="#"){if(e.gullet.future().text==="{"){o=e.gullet.future(),h[s].push("{");break}if(r=e.gullet.popToken(),!/^[1-9]$/.test(r.text))throw new _('Invalid argument number "'+r.text+'"');if(parseInt(r.text)!==s+1)throw new _('Argument number "'+r.text+'" out of order');s++,h.push([])}else{if(r.text==="EOF")throw new _("Expected a macro definition");h[s].push(r.text)}var c=e.gullet.consumeArg(),m=c.tokens;return o&&m.unshift(o),(t==="\\edef"||t==="\\xdef")&&(m=e.gullet.expandTokens(m),m.reverse()),e.gullet.macros.set(n,{tokens:m,numArgs:s,delimiters:h},t===mr[t]),{type:"internal",mode:e.mode}}});R({type:"internal",names:["\\let","\\\\globallet"],numArgs:0,allowedInText:!0,primitive:!0,handler(a){var e=a.parser,t=a.funcName,r=Ls(e.gullet.popToken());e.gullet.consumeSpaces();var n=rc(e);return Fs(e,r,n,t==="\\\\globallet"),{type:"internal",mode:e.mode}}});R({type:"internal",names:["\\futurelet","\\\\globalfuture"],numArgs:0,allowedInText:!0,primitive:!0,handler(a){var e=a.parser,t=a.funcName,r=Ls(e.gullet.popToken()),n=e.gullet.popToken(),s=e.gullet.popToken();return Fs(e,r,s,t==="\\\\globalfuture"),e.gullet.pushToken(s),e.gullet.pushToken(n),{type:"internal",mode:e.mode}}});var Ot=function(e,t,r){var n=ee.math[e]&&ee.math[e].replace,s=$r(n||e,t,r);if(!s)throw new Error("Unsupported symbol "+e+" and font size "+t+".");return s},Lr=function(e,t,r,n){var s=r.havingBaseStyle(t),o=T(n.concat(s.sizingClasses(r)),[e],r),h=s.sizeMultiplier/r.sizeMultiplier;return o.height*=h,o.depth*=h,o.maxFontSize=s.sizeMultiplier,o},js=function(e,t,r){var n=t.havingBaseStyle(r),s=(1-t.sizeMultiplier/n.sizeMultiplier)*t.fontMetrics().axisHeight;e.classes.push("delimcenter"),e.style.top=E(s),e.height-=s,e.depth+=s},nc=function(e,t,r,n,s,o){var h=ve(e,"Main-Regular",s,n),c=Lr(h,t,n,o);return js(c,n,t),c},sc=function(e,t,r,n){return ve(e,"Size"+t+"-Regular",r,n)},Ns=function(e,t,r,n,s,o){var h=sc(e,t,s,n),c=Lr(T(["delimsizing","size"+t],[h],n),j.TEXT,n,o);return r&&js(c,n,j.TEXT),c},La=function(e,t,r){var n;t==="Size1-Regular"?n="delim-size1":n="delim-size4";var s=T(["delimsizinginner",n],[T([],[ve(e,t,r)])]);return{type:"elem",elem:s}},Fa=function(e,t,r){var n=Ne["Size4-Regular"][e.charCodeAt(0)]?Ne["Size4-Regular"][e.charCodeAt(0)][4]:Ne["Size1-Regular"][e.charCodeAt(0)][4],s=new ot("inner",oh(e,Math.round(1e3*t))),o=new Qe([s],{width:E(n),height:E(t),style:"width:"+E(n),viewBox:"0 0 "+1e3*n+" "+Math.round(1e3*t),preserveAspectRatio:"xMinYMin"}),h=lt([],[o],r);return h.height=t,h.style.height=E(t),h.style.width=E(n),{type:"elem",elem:h}},pr=.008,oa={type:"kern",size:-1*pr},ic=new Set(["|","\\lvert","\\rvert","\\vert"]),oc=new Set(["\\|","\\lVert","\\rVert","\\Vert"]),Gs=function(e,t,r,n,s,o){var h,c,m,p,f="",x=0;h=m=p=e,c=null;var b="Size1-Regular";e==="\\uparrow"?m=p="⏐":e==="\\Uparrow"?m=p="‖":e==="\\downarrow"?h=m="⏐":e==="\\Downarrow"?h=m="‖":e==="\\updownarrow"?(h="\\uparrow",m="⏐",p="\\downarrow"):e==="\\Updownarrow"?(h="\\Uparrow",m="‖",p="\\Downarrow"):ic.has(e)?(m="∣",f="vert",x=333):oc.has(e)?(m="∥",f="doublevert",x=556):e==="["||e==="\\lbrack"?(h="⎡",m="⎢",p="⎣",b="Size4-Regular",f="lbrack",x=667):e==="]"||e==="\\rbrack"?(h="⎤",m="⎥",p="⎦",b="Size4-Regular",f="rbrack",x=667):e==="\\lfloor"||e==="⌊"?(m=h="⎢",p="⎣",b="Size4-Regular",f="lfloor",x=667):e==="\\lceil"||e==="⌈"?(h="⎡",m=p="⎢",b="Size4-Regular",f="lceil",x=667):e==="\\rfloor"||e==="⌋"?(m=h="⎥",p="⎦",b="Size4-Regular",f="rfloor",x=667):e==="\\rceil"||e==="⌉"?(h="⎤",m=p="⎥",b="Size4-Regular",f="rceil",x=667):e==="("||e==="\\lparen"?(h="⎛",m="⎜",p="⎝",b="Size4-Regular",f="lparen",x=875):e===")"||e==="\\rparen"?(h="⎞",m="⎟",p="⎠",b="Size4-Regular",f="rparen",x=875):e==="\\{"||e==="\\lbrace"?(h="⎧",c="⎨",p="⎩",m="⎪",b="Size4-Regular"):e==="\\}"||e==="\\rbrace"?(h="⎫",c="⎬",p="⎭",m="⎪",b="Size4-Regular"):e==="\\lgroup"||e==="⟮"?(h="⎧",p="⎩",m="⎪",b="Size4-Regular"):e==="\\rgroup"||e==="⟯"?(h="⎫",p="⎭",m="⎪",b="Size4-Regular"):e==="\\lmoustache"||e==="⎰"?(h="⎧",p="⎭",m="⎪",b="Size4-Regular"):(e==="\\rmoustache"||e==="⎱")&&(h="⎫",p="⎩",m="⎪",b="Size4-Regular");var y=Ot(h,b,s),k=y.height+y.depth,S=Ot(m,b,s),D=S.height+S.depth,M=Ot(p,b,s),C=M.height+M.depth,B=0,P=1;if(c!==null){var L=Ot(c,b,s);B=L.height+L.depth,P=2}var N=k+C+B,H=Math.max(0,Math.ceil((t-N)/(P*D))),W=N+H*P*D,Z=n.fontMetrics().axisHeight;r&&(Z*=n.sizeMultiplier);var he=W/2-Z,se=[];if(f.length>0){var ye=W-k-C,ce=Math.round(W*1e3),xe=lh(f,Math.round(ye*1e3)),Se=new ot(f,xe),Ue=E(x/1e3),me=E(ce/1e3),Ae=new Qe([Se],{width:Ue,height:me,viewBox:"0 0 "+x+" "+ce}),Ee=lt([],[Ae],n);Ee.height=ce/1e3,Ee.style.width=Ue,Ee.style.height=me,se.push({type:"elem",elem:Ee})}else{if(se.push(La(p,b,s)),se.push(oa),c===null){var Ie=W-k-C+2*pr;se.push(Fa(m,Ie,n))}else{var Pe=(W-k-C-B)/2+2*pr;se.push(Fa(m,Pe,n)),se.push(oa),se.push(La(c,b,s)),se.push(oa),se.push(Fa(m,Pe,n))}se.push(oa),se.push(La(h,b,s))}var Q=n.havingBaseStyle(j.TEXT),Be=X({positionType:"bottom",positionData:he,children:se});return Lr(T(["delimsizing","mult"],[Be],Q),j.TEXT,n,o)},ja=80,Na=.08,Ga=function(e,t,r,n,s){var o=ih(e,n,r),h=new ot(e,o),c=new Qe([h],{width:"400em",height:E(t),viewBox:"0 0 400000 "+r,preserveAspectRatio:"xMinYMin slice"});return lt(["hide-tail"],[c],s)},lc=function(e,t){var r=t.havingBaseSizing(),n=Xs("\\surd",e*r.sizeMultiplier,Us,r),s=r.sizeMultiplier,o=Math.max(0,t.minRuleThickness-t.fontMetrics().sqrtRuleThickness),h,c,m,p,f;return n.type==="small"?(p=1e3+1e3*o+ja,e<1?s=1:e<1.4&&(s=.7),c=(1+o+Na)/s,m=(1+o)/s,h=Ga("sqrtMain",c,p,o,t),h.style.minWidth="0.853em",f=.833/s):n.type==="large"?(p=(1e3+ja)*Lt[n.size],m=(Lt[n.size]+o)/s,c=(Lt[n.size]+o+Na)/s,h=Ga("sqrtSize"+n.size,c,p,o,t),h.style.minWidth="1.02em",f=1/s):(c=e+o+Na,m=e+o,p=Math.floor(1e3*e+o)+ja,h=Ga("sqrtTall",c,p,o,t),h.style.minWidth="0.742em",f=1.056),h.height=m,h.style.height=E(c),{span:h,advanceWidth:f,ruleWidth:(t.fontMetrics().sqrtRuleThickness+o)*s}},Hs=new Set(["(","\\lparen",")","\\rparen","[","\\lbrack","]","\\rbrack","\\{","\\lbrace","\\}","\\rbrace","\\lfloor","\\rfloor","⌊","⌋","\\lceil","\\rceil","⌈","⌉","\\surd"]),hc=new Set(["\\uparrow","\\downarrow","\\updownarrow","\\Uparrow","\\Downarrow","\\Updownarrow","|","\\|","\\vert","\\Vert","\\lvert","\\rvert","\\lVert","\\rVert","\\lgroup","\\rgroup","⟮","⟯","\\lmoustache","\\rmoustache","⎰","⎱"]),Ws=new Set(["<",">","\\langle","\\rangle","/","\\backslash","\\lt","\\gt"]),Lt=[0,1.2,1.8,2.4,3],Vs=function(e,t,r,n,s){if(e==="<"||e==="\\lt"||e==="⟨"?e="\\langle":(e===">"||e==="\\gt"||e==="⟩")&&(e="\\rangle"),Hs.has(e)||Ws.has(e))return Ns(e,t,!1,r,n,s);if(hc.has(e))return Gs(e,Lt[t],!1,r,n,s);throw new _("Illegal delimiter: '"+e+"'")},cc=[{type:"small",style:j.SCRIPTSCRIPT},{type:"small",style:j.SCRIPT},{type:"small",style:j.TEXT},{type:"large",size:1},{type:"large",size:2},{type:"large",size:3},{type:"large",size:4}],dc=[{type:"small",style:j.SCRIPTSCRIPT},{type:"small",style:j.SCRIPT},{type:"small",style:j.TEXT},{type:"stack"}],Us=[{type:"small",style:j.SCRIPTSCRIPT},{type:"small",style:j.SCRIPT},{type:"small",style:j.TEXT},{type:"large",size:1},{type:"large",size:2},{type:"large",size:3},{type:"large",size:4},{type:"stack"}],uc=function(e){if(e.type==="small")return"Main-Regular";if(e.type==="large")return"Size"+e.size+"-Regular";if(e.type==="stack")return"Size4-Regular";var t=e.type;throw new Error("Add support for delim type '"+t+"' here.")},Xs=function(e,t,r,n){for(var s=Math.min(2,3-n.style.size),o=s;o<r.length;o++){var h=r[o];if(h.type==="stack")break;var c=Ot(e,uc(h),"math"),m=c.height+c.depth;if(h.type==="small"){var p=n.havingBaseStyle(h.style);m*=p.sizeMultiplier}if(m>t)return h}return r[r.length-1]},fr=function(e,t,r,n,s,o){e==="<"||e==="\\lt"||e==="⟨"?e="\\langle":(e===">"||e==="\\gt"||e==="⟩")&&(e="\\rangle");var h;Ws.has(e)?h=cc:Hs.has(e)?h=Us:h=dc;var c=Xs(e,t,h,n);return c.type==="small"?nc(e,c.style,r,n,s,o):c.type==="large"?Ns(e,c.size,r,n,s,o):Gs(e,t,r,n,s,o)},Ha=function(e,t,r,n,s,o){var h=n.fontMetrics().axisHeight*n.sizeMultiplier,c=901,m=5/n.fontMetrics().ptPerEm,p=Math.max(t-h,r+h),f=Math.max(p/500*c,2*p-m);return fr(e,f,!0,n,s,o)},In={"\\bigl":{mclass:"mopen",size:1},"\\Bigl":{mclass:"mopen",size:2},"\\biggl":{mclass:"mopen",size:3},"\\Biggl":{mclass:"mopen",size:4},"\\bigr":{mclass:"mclose",size:1},"\\Bigr":{mclass:"mclose",size:2},"\\biggr":{mclass:"mclose",size:3},"\\Biggr":{mclass:"mclose",size:4},"\\bigm":{mclass:"mrel",size:1},"\\Bigm":{mclass:"mrel",size:2},"\\biggm":{mclass:"mrel",size:3},"\\Biggm":{mclass:"mrel",size:4},"\\big":{mclass:"mord",size:1},"\\Big":{mclass:"mord",size:2},"\\bigg":{mclass:"mord",size:3},"\\Bigg":{mclass:"mord",size:4}},mc=new Set(["(","\\lparen",")","\\rparen","[","\\lbrack","]","\\rbrack","\\{","\\lbrace","\\}","\\rbrace","\\lfloor","\\rfloor","⌊","⌋","\\lceil","\\rceil","⌈","⌉","<",">","\\langle","⟨","\\rangle","⟩","\\lt","\\gt","\\lvert","\\rvert","\\lVert","\\rVert","\\lgroup","\\rgroup","⟮","⟯","\\lmoustache","\\rmoustache","⎰","⎱","/","\\backslash","|","\\vert","\\|","\\Vert","\\uparrow","\\Uparrow","\\downarrow","\\Downarrow","\\updownarrow","\\Updownarrow","."]);function Pn(a){return"isMiddle"in a}function Ma(a,e){var t=Aa(a);if(t&&mc.has(t.text))return t;throw t?new _("Invalid delimiter '"+t.text+"' after '"+e.funcName+"'",a):new _("Invalid delimiter type '"+a.type+"'",a)}R({type:"delimsizing",names:["\\bigl","\\Bigl","\\biggl","\\Biggl","\\bigr","\\Bigr","\\biggr","\\Biggr","\\bigm","\\Bigm","\\biggm","\\Biggm","\\big","\\Big","\\bigg","\\Bigg"],numArgs:1,argTypes:["primitive"],handler:(a,e)=>{var t=Ma(Ht(e[0]),a);return{type:"delimsizing",mode:a.parser.mode,size:In[a.funcName].size,mclass:In[a.funcName].mclass,delim:t.text}},htmlBuilder:(a,e)=>a.delim==="."?T([a.mclass]):Vs(a.delim,a.size,e,a.mode,[a.mclass]),mathmlBuilder:a=>{var e=[];a.delim!=="."&&e.push($e(a.delim,a.mode));var t=new z("mo",e);a.mclass==="mopen"||a.mclass==="mclose"?t.setAttribute("fence","true"):t.setAttribute("fence","false"),t.setAttribute("stretchy","true");var r=E(Lt[a.size]);return t.setAttribute("minsize",r),t.setAttribute("maxsize",r),t}});function Bn(a){if(!a.body)throw new Error("Bug: The leftright ParseNode wasn't fully parsed.")}R({type:"leftright-right",names:["\\right"],numArgs:1,primitive:!0,handler:(a,e)=>{var t=a.parser.gullet.macros.get("\\current@color");if(t&&typeof t!="string")throw new _("\\current@color set to non-string in \\right");return{type:"leftright-right",mode:a.parser.mode,delim:Ma(e[0],a).text,color:t}}});R({type:"leftright",names:["\\left"],numArgs:1,primitive:!0,handler:(a,e)=>{var t=Ma(e[0],a),r=a.parser;++r.leftrightDepth;var n=r.parseExpression(!1);--r.leftrightDepth,r.expect("\\right",!1);var s=G(r.parseFunction(),"leftright-right");return{type:"leftright",mode:r.mode,body:n,left:t.text,right:s.delim,rightColor:s.color}},htmlBuilder:(a,e)=>{Bn(a);for(var t=ue(a.body,e,!0,["mopen","mclose"]),r=0,n=0,s=!1,o=0;o<t.length;o++){var h=t[o];Pn(h)?s=!0:(r=Math.max(t[o].height,r),n=Math.max(t[o].depth,n))}r*=e.sizeMultiplier,n*=e.sizeMultiplier;var c;if(a.left==="."?c=Wt(e,["mopen"]):c=Ha(a.left,r,n,e,a.mode,["mopen"]),t.unshift(c),s)for(var m=1;m<t.length;m++){var p=t[m];if(Pn(p)){var f=p.isMiddle;t[m]=Ha(f.delim,r,n,f.options,a.mode,[])}}var x;if(a.right===".")x=Wt(e,["mclose"]);else{var b=a.rightColor?e.withColor(a.rightColor):e;x=Ha(a.right,r,n,b,a.mode,["mclose"])}return t.push(x),T(["minner"],t,e)},mathmlBuilder:(a,e)=>{Bn(a);var t=ze(a.body,e);if(a.left!=="."){var r=new z("mo",[$e(a.left,a.mode)]);r.setAttribute("fence","true"),t.unshift(r)}if(a.right!=="."){var n=new z("mo",[$e(a.right,a.mode)]);n.setAttribute("fence","true"),a.rightColor&&n.setAttribute("mathcolor",a.rightColor),t.push(n)}return Br(t)}});R({type:"middle",names:["\\middle"],numArgs:1,primitive:!0,handler:(a,e)=>{var t=Ma(e[0],a);if(!a.parser.leftrightDepth)throw new _("\\middle without preceding \\left",t);return{type:"middle",mode:a.parser.mode,delim:t.text}},htmlBuilder:(a,e)=>{var t;return a.delim==="."?t=Wt(e,[]):(t=Vs(a.delim,1,e,a.mode,[]),t.isMiddle={delim:a.delim,options:e}),t},mathmlBuilder:(a,e)=>{var t=a.delim==="\\vert"||a.delim==="|"?$e("|","text"):$e(a.delim,a.mode),r=new z("mo",[t]);return r.setAttribute("fence","true"),r.setAttribute("lspace","0.05em"),r.setAttribute("rspace","0.05em"),r}});var pc=(a,e)=>{var t=Dt(V(a.body,e),e),r=a.label.slice(1),n=e.sizeMultiplier,s,o,h=Je(a.body);if(r==="sout")s=T(["katex-stretchy","katex-sout"]),s.height=e.fontMetrics().defaultRuleThickness/n,o=-.5*e.fontMetrics().xHeight;else if(r==="phase"){var c=re({number:.6,unit:"pt"},e),m=re({number:.35,unit:"ex"},e),p=e.havingBaseSizing();n=n/p.sizeMultiplier;var f=t.height+t.depth+c+m;t.style.paddingLeft=E(f/2+c);var x=Math.floor(1e3*f*n),b=nh(x),y=new Qe([new ot("phase",b)],{width:"400em",height:E(x/1e3),viewBox:"0 0 400000 "+x,preserveAspectRatio:"xMinYMin slice"});s=lt(["hide-tail"],[y],e),s.style.height=E(f),o=t.depth+c+m}else{/cancel/.test(r)?h||t.classes.push("cancel-pad"):r==="angl"?t.classes.push("anglpad"):t.classes.push("boxpad");var k,S,D=0;/box/.test(r)?(D=Math.max(e.fontMetrics().fboxrule,e.minRuleThickness),k=e.fontMetrics().fboxsep+(r==="colorbox"?0:D),S=k):r==="angl"?(D=Math.max(e.fontMetrics().defaultRuleThickness,e.minRuleThickness),k=4*D,S=Math.max(0,.25-t.depth)):(k=h?.2:0,S=k),s=jh(t,r,k,S,e),/fbox|boxed|fcolorbox/.test(r)?(s.style.borderStyle="solid",s.style.borderWidth=E(D)):r==="angl"&&D!==.049&&(s.style.borderTopWidth=E(D),s.style.borderRightWidth=E(D)),o=t.depth+S,a.backgroundColor&&(s.style.backgroundColor=a.backgroundColor,a.borderColor&&(s.style.borderColor=a.borderColor))}var M;if(a.backgroundColor)M=X({positionType:"individualShift",children:[{type:"elem",elem:s,shift:o},{type:"elem",elem:t,shift:0}]});else{var C=/cancel|phase/.test(r)?["svg-align"]:[];M=X({positionType:"individualShift",children:[{type:"elem",elem:t,shift:0},{type:"elem",elem:s,shift:o,wrapperClasses:C}]})}return/cancel/.test(r)&&(M.height=t.height,M.depth=t.depth),/cancel/.test(r)&&!h?T(["mord","cancel-lap"],[M],e):T(["mord"],[M],e)},fc=(a,e)=>{var t,r=new z(a.label.includes("colorbox")?"mpadded":"menclose",[Y(a.body,e)]);switch(a.label){case"\\cancel":r.setAttribute("notation","updiagonalstrike");break;case"\\bcancel":r.setAttribute("notation","downdiagonalstrike");break;case"\\phase":r.setAttribute("notation","phasorangle");break;case"\\sout":r.setAttribute("notation","horizontalstrike");break;case"\\fbox":r.setAttribute("notation","box");break;case"\\angl":r.setAttribute("notation","actuarial");break;case"\\fcolorbox":case"\\colorbox":if(t=e.fontMetrics().fboxsep*e.fontMetrics().ptPerEm,r.setAttribute("width","+"+2*t+"pt"),r.setAttribute("height","+"+2*t+"pt"),r.setAttribute("lspace",t+"pt"),r.setAttribute("voffset",t+"pt"),a.label==="\\fcolorbox"){var n=Math.max(e.fontMetrics().fboxrule,e.minRuleThickness);r.setAttribute("style","border: "+E(n)+" solid "+a.borderColor)}break;case"\\xcancel":r.setAttribute("notation","updiagonalstrike downdiagonalstrike");break}return a.backgroundColor&&r.setAttribute("mathbackground",a.backgroundColor),r};R({type:"enclose",names:["\\colorbox"],numArgs:2,allowedInText:!0,argTypes:["color","hbox"],handler(a,e,t){var r=a.parser,n=a.funcName,s=G(e[0],"color-token").color,o=e[1];return{type:"enclose",mode:r.mode,label:n,backgroundColor:s,body:o}},htmlBuilder:pc,mathmlBuilder:fc});R({type:"enclose",names:["\\fcolorbox"],numArgs:3,allowedInText:!0,argTypes:["color","color","hbox"],handler(a,e,t){var r=a.parser,n=a.funcName,s=G(e[0],"color-token").color,o=G(e[1],"color-token").color,h=e[2];return{type:"enclose",mode:r.mode,label:n,backgroundColor:o,borderColor:s,body:h}}});R({type:"enclose",names:["\\fbox"],numArgs:1,argTypes:["hbox"],allowedInText:!0,handler(a,e){var t=a.parser;return{type:"enclose",mode:t.mode,label:"\\fbox",body:e[0]}}});R({type:"enclose",names:["\\cancel","\\bcancel","\\xcancel","\\phase"],numArgs:1,handler(a,e){var t=a.parser,r=a.funcName,n=e[0];return{type:"enclose",mode:t.mode,label:r,body:n}}});R({type:"enclose",names:["\\sout"],numArgs:1,allowedInText:!0,handler(a,e){var t=a.parser,r=a.funcName;t.mode==="math"&&t.settings.reportNonstrict("mathVsSout","LaTeX's \\sout works only in text mode");var n=e[0];return{type:"enclose",mode:t.mode,label:r,body:n}}});R({type:"enclose",names:["\\angl"],numArgs:1,argTypes:["hbox"],allowedInText:!1,handler(a,e){var t=a.parser;return{type:"enclose",mode:t.mode,label:"\\angl",body:e[0]}}});var Zs={};function He(a){for(var e=a.type,t=a.names,r=a.props,n=a.handler,s=a.htmlBuilder,o=a.mathmlBuilder,h={type:e,numArgs:r.numArgs||0,allowedInText:!1,numOptionalArgs:0,handler:n},c=0;c<t.length;++c)Zs[t[c]]=h;s&&(Nt[e]=s),o&&(Gt[e]=o)}var Ks={};function u(a,e){Ks[a]=e}class ke{constructor(e,t,r){this.lexer=void 0,this.start=void 0,this.end=void 0,this.lexer=e,this.start=t,this.end=r}static range(e,t){return t?!e||!e.loc||!t.loc||e.loc.lexer!==t.loc.lexer?null:new ke(e.loc.lexer,e.loc.start,t.loc.end):e&&e.loc}}class Te{constructor(e,t){this.text=void 0,this.loc=void 0,this.noexpand=void 0,this.treatAsRelax=void 0,this.text=e,this.loc=t}range(e,t){return new Te(t,ke.range(this,e))}}function qn(a){var e=[];a.consumeSpaces();var t=a.fetch().text;for(t==="\\relax"&&(a.consume(),a.consumeSpaces(),t=a.fetch().text);t==="\\hline"||t==="\\hdashline";)a.consume(),e.push(t==="\\hdashline"),a.consumeSpaces(),t=a.fetch().text;return e}var _a=a=>{var e=a.parser.settings;if(!e.displayMode)throw new _("{"+a.envName+"} can be used only in display mode.")},gc=new Set(["gather","gather*"]);function Fr(a){if(!a.includes("ed"))return!a.includes("*")}function ct(a,e,t){var r=e.hskipBeforeAndAfter,n=e.addJot,s=e.cols,o=e.arraystretch,h=e.colSeparationType,c=e.autoTag,m=e.singleRow,p=e.emptySingleRow,f=e.maxNumCols,x=e.leqno;if(a.gullet.beginGroup(),m||a.gullet.macros.set("\\cr","\\\\\\relax"),!o){var b=a.gullet.expandMacroAsText("\\arraystretch");if(b==null)o=1;else if(o=parseFloat(b),!o||o<0)throw new _("Invalid \\arraystretch: "+b)}a.gullet.beginGroup();var y=[],k=[y],S=[],D=[],M=c!=null?[]:void 0;function C(){c&&a.gullet.macros.set("\\@eqnsw","1",!0)}function B(){M&&(a.gullet.macros.get("\\df@tag")?(M.push(a.subparse([new Te("\\df@tag")])),a.gullet.macros.set("\\df@tag",void 0,!0)):M.push(!!c&&a.gullet.macros.get("\\@eqnsw")==="1"))}for(C(),D.push(qn(a));;){var P=a.parseExpression(!1,m?"\\end":"\\\\");a.gullet.endGroup(),a.gullet.beginGroup();var L={type:"ordgroup",mode:a.mode,body:P};t&&(L={type:"styling",mode:a.mode,style:t,resetFont:!0,body:[L]}),y.push(L);var N=a.fetch().text;if(N==="&"){if(f&&y.length===f){if(m||h)throw new _("Too many tab characters: &",a.nextToken);a.settings.reportNonstrict("textEnv","Too few columns specified in the {array} column argument.")}a.consume()}else if(N==="\\end"){B(),y.length===1&&L.type==="styling"&&L.body.length===1&&L.body[0].type==="ordgroup"&&L.body[0].body.length===0&&(k.length>1||!p)&&!Array.isArray(M==null?void 0:M[M.length-1])&&!(c&&(M==null?void 0:M[M.length-1])===!0)&&k.pop(),D.length<k.length+1&&D.push([]);break}else if(N==="\\\\"){a.consume();var H=void 0;a.gullet.future().text!==" "&&(H=a.parseSizeGroup(!0)),S.push(H?H.value:null),B(),D.push(qn(a)),y=[],k.push(y),C()}else throw new _("Expected & or \\\\ or \\cr or \\end",a.nextToken)}return a.gullet.endGroup(),a.gullet.endGroup(),{type:"array",mode:a.mode,addJot:n,arraystretch:o,body:k,cols:s,rowGaps:S,hskipBeforeAndAfter:r,hLinesBeforeRow:D,colSeparationType:h,tags:M,leqno:x}}function jr(a){return a.slice(0,1)==="d"?"display":"text"}var We=function(e,t){var r,n,s=e.body.length,o=e.hLinesBeforeRow,h=0,c=new Array(s),m=[],p=Math.max(t.fontMetrics().arrayRuleWidth,t.minRuleThickness),f=1/t.fontMetrics().ptPerEm,x=5*f;if(e.colSeparationType&&e.colSeparationType==="small"){var b=t.havingStyle(j.SCRIPT).sizeMultiplier;x=.2778*(b/t.sizeMultiplier)}var y=e.colSeparationType==="CD"?re({number:3,unit:"ex"},t):12*f,k=3*f,S=e.arraystretch*y,D=.7*S,M=.3*S,C=0;function B(Jt){for(var ea=0;ea<Jt.length;++ea)ea>0&&(C+=.25),m.push({pos:C,isDashed:Jt[ea]})}for(B(o[0]),r=0;r<e.body.length;++r){var P=e.body[r],L=D,N=M;h<P.length&&(h=P.length);var H={cells:new Array(P.length),height:0,depth:0,pos:0};for(n=0;n<P.length;++n){var W=V(P[n],t);N<W.depth&&(N=W.depth),L<W.height&&(L=W.height),H.cells[n]=W}var Z=e.rowGaps[r],he=0;Z&&(he=re(Z,t),he>0&&(he+=M,N<he&&(N=he),he=0)),e.addJot&&r<e.body.length-1&&(N+=k),H.height=L,H.depth=N,C+=L,H.pos=C,C+=N+he,c[r]=H,B(o[r+1])}var se=C/2+t.fontMetrics().axisHeight,ye=e.cols||[],ce=[],xe,Se,Ue=[];if(e.tags&&e.tags.some(Jt=>Jt))for(r=0;r<s;++r){var me=c[r],Ae=me.pos-se,Ee=e.tags[r],Ie=void 0;Ee===!0?Ie=T(["eqn-num"],[],t):Ee===!1?Ie=T([],[],t):Ie=T([],ue(Ee,t,!0),t),Ie.depth=me.depth,Ie.height=me.height,Ue.push({type:"elem",elem:Ie,shift:Ae})}for(n=0,Se=0;n<h||Se<ye.length;++n,++Se){for(var Pe,Q=ye[Se],Be=!0;((De=Q)==null?void 0:De.type)==="separator";){var De;if(Be||(xe=T(["arraycolsep"],[]),xe.style.width=E(t.fontMetrics().doubleRuleSep),ce.push(xe)),Q.separator==="|"||Q.separator===":"){var dt=Q.separator==="|"?"solid":"dashed",Fe=T(["vertical-separator"],[],t);Fe.style.height=E(C),Fe.style.borderRightWidth=E(p),Fe.style.borderRightStyle=dt,Fe.style.margin="0 "+E(-p/2);var Vr=C-se;Vr&&(Fe.style.verticalAlign=E(-Vr)),ce.push(Fe)}else throw new _("Invalid separator type: "+Q.separator);Se++,Q=ye[Se],Be=!1}if(!(n>=h)){var St=void 0;if(n>0||e.hskipBeforeAndAfter){var Ur,Xr;St=(Ur=(Xr=Q)==null?void 0:Xr.pregap)!=null?Ur:x,St!==0&&(xe=T(["arraycolsep"],[]),xe.style.width=E(St),ce.push(xe))}var Zr=[];for(r=0;r<s;++r){var Kt=c[r],Yt=Kt.cells[n];if(Yt){var fi=Kt.pos-se;Yt.depth=Kt.depth,Yt.height=Kt.height,Zr.push({type:"elem",elem:Yt,shift:fi})}}var gi=X({positionType:"individualShift",children:Zr}),vi=T(["col-align-"+(((Pe=Q)==null?void 0:Pe.align)||"c")],[gi]);if(ce.push(vi),n<h-1||e.hskipBeforeAndAfter){var Kr,Yr;St=(Kr=(Yr=Q)==null?void 0:Yr.postgap)!=null?Kr:x,St!==0&&(xe=T(["arraycolsep"],[]),xe.style.width=E(St),ce.push(xe))}}}var Qt=T(["mtable"],ce);if(m.length>0){for(var bi=Et("katex-hline",t,p),wi=Et("katex-hdashline",t,p),Ea=[{type:"elem",elem:Qt,shift:0}];m.length>0;){var Qr=m.pop(),Jr=Qr.pos-se;Qr.isDashed?Ea.push({type:"elem",elem:wi,shift:Jr}):Ea.push({type:"elem",elem:bi,shift:Jr})}Qt=X({positionType:"individualShift",children:Ea})}if(Ue.length===0)return T(["mord"],[Qt],t);var yi=X({positionType:"individualShift",children:Ue}),xi=T(["katex-tag"],[yi],t);return tt([Qt,xi])},vc={c:"center ",l:"left ",r:"right "},Ve=function(e,t){for(var r=[],n=new z("mtd",[],["mtr-glue"]),s=new z("mtd",[],["mml-eqn-num"]),o=0;o<e.body.length;o++){for(var h=e.body[o],c=[],m=0;m<h.length;m++)c.push(new z("mtd",[Y(h[m],t)]));e.tags&&e.tags[o]&&(c.unshift(n),c.push(n),e.leqno?c.unshift(s):c.push(s)),r.push(new z("mtr",c))}var p=new z("mtable",r),f=e.arraystretch===.5?.1:.16+e.arraystretch-1+(e.addJot?.09:0);p.setAttribute("rowspacing",E(f));var x="",b="";if(e.cols&&e.cols.length>0){var y=e.cols,k="",S=!1,D=0,M=y.length;y[0].type==="separator"&&(x+="top ",D=1),y[y.length-1].type==="separator"&&(x+="bottom ",M-=1);for(var C=D;C<M;C++){var B=y[C];B.type==="align"?(b+=vc[B.align],S&&(k+="none "),S=!0):B.type==="separator"&&S&&(k+=B.separator==="|"?"solid ":"dashed ",S=!1)}p.setAttribute("columnalign",b.trim()),/[sd]/.test(k)&&p.setAttribute("columnlines",k.trim())}if(e.colSeparationType==="align"){for(var P=e.cols||[],L="",N=1;N<P.length;N++)L+=N%2?"0em ":"1em ";p.setAttribute("columnspacing",L.trim())}else e.colSeparationType==="alignat"||e.colSeparationType==="gather"?p.setAttribute("columnspacing","0em"):e.colSeparationType==="small"?p.setAttribute("columnspacing","0.2778em"):e.colSeparationType==="CD"?p.setAttribute("columnspacing","0.5em"):p.setAttribute("columnspacing","1em");var H="",W=e.hLinesBeforeRow;x+=W[0].length>0?"left ":"",x+=W[W.length-1].length>0?"right ":"";for(var Z=1;Z<W.length-1;Z++)H+=W[Z].length===0?"none ":W[Z][0]?"dashed ":"solid ";return/[sd]/.test(H)&&p.setAttribute("rowlines",H.trim()),x!==""&&(p=new z("menclose",[p]),p.setAttribute("notation",x.trim())),e.arraystretch&&e.arraystretch<1&&(p=new z("mstyle",[p]),p.setAttribute("scriptlevel","1")),p},Ys=function(e,t){e.envName.includes("ed")||_a(e);var r=[],n=e.envName==="split",s=ct(e.parser,{cols:r,addJot:!0,autoTag:n?void 0:Fr(e.envName),emptySingleRow:!0,colSeparationType:e.envName.includes("at")?"alignat":"align",maxNumCols:n?2:void 0,leqno:e.parser.settings.leqno},"display"),o=0,h=0,c={type:"ordgroup",mode:e.mode,body:[]};if(t[0]&&t[0].type==="ordgroup"){var m="Number of columns should be a positive integer",p=Or(t[0],m);if(!/^[0-9]+$/.test(p)||Number(p)<1)throw new _(m,t[0]);o=Number(p),h=o*2}var f=!h;s.body.forEach(function(k){for(var S=1;S<k.length;S+=2){var D=G(k[S],"styling"),M=G(D.body[0],"ordgroup");M.body.unshift(c)}if(f)h<k.length&&(h=k.length);else{var C=k.length/2;if(o<C)throw new _("Too many math in a row: "+("expected "+o+", but got "+C),k[0])}});for(var x=0;x<h;++x){var b="r",y=0;x%2===1?b="l":x>0&&f&&(y=1),r[x]={type:"align",align:b,pregap:y,postgap:0}}return s.colSeparationType=f?"align":"alignat",s};He({type:"array",names:["array","darray"],props:{numArgs:1},handler(a,e){var t=Aa(e[0]),r=t?[e[0]]:G(e[0],"ordgroup").body,n=r.map(function(o){var h=Sa(o),c=h.text;if("lcr".includes(c))return{type:"align",align:c};if(c==="|")return{type:"separator",separator:"|"};if(c===":")return{type:"separator",separator:":"};throw new _("Unknown column alignment: "+c,o)}),s={cols:n,hskipBeforeAndAfter:!0,maxNumCols:n.length};return ct(a.parser,s,jr(a.envName))},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["matrix","pmatrix","bmatrix","Bmatrix","vmatrix","Vmatrix","matrix*","pmatrix*","bmatrix*","Bmatrix*","vmatrix*","Vmatrix*"],props:{numArgs:0},handler(a){var e={matrix:null,pmatrix:["(",")"],bmatrix:["[","]"],Bmatrix:["\\{","\\}"],vmatrix:["|","|"],Vmatrix:["\\Vert","\\Vert"]}[a.envName.replace("*","")],t="c",r={hskipBeforeAndAfter:!1,cols:[{type:"align",align:t}]};if(a.envName.charAt(a.envName.length-1)==="*"){var n=a.parser;if(n.consumeSpaces(),n.fetch().text==="["){if(n.consume(),n.consumeSpaces(),t=n.fetch().text,!"lcr".includes(t))throw new _("Expected l or c or r",n.nextToken);n.consume(),n.consumeSpaces(),n.expect("]"),n.consume(),r.cols=[{type:"align",align:t}]}}var s=ct(a.parser,r,jr(a.envName)),o=Math.max(0,...s.body.map(h=>h.length));return s.cols=new Array(o).fill({type:"align",align:t}),e?{type:"leftright",mode:a.mode,body:[s],left:e[0],right:e[1],rightColor:void 0}:s},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["smallmatrix"],props:{numArgs:0},handler(a){var e={arraystretch:.5},t=ct(a.parser,e,"script");return t.colSeparationType="small",t},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["subarray"],props:{numArgs:1},handler(a,e){var t=Aa(e[0]),r=t?[e[0]]:G(e[0],"ordgroup").body,n=r.map(function(h){var c=Sa(h),m=c.text;if("lc".includes(m))return{type:"align",align:m};throw new _("Unknown column alignment: "+m,h)});if(n.length>1)throw new _("{subarray} can contain only one column");var s={cols:n,hskipBeforeAndAfter:!1,arraystretch:.5},o=ct(a.parser,s,"script");if(o.body.length>0&&o.body[0].length>1)throw new _("{subarray} can contain only one column");return o},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["cases","dcases","rcases","drcases"],props:{numArgs:0},handler(a){var e={arraystretch:1.2,cols:[{type:"align",align:"l",pregap:0,postgap:1},{type:"align",align:"l",pregap:0,postgap:0}]},t=ct(a.parser,e,jr(a.envName));return{type:"leftright",mode:a.mode,body:[t],left:a.envName.includes("r")?".":"\\{",right:a.envName.includes("r")?"\\}":".",rightColor:void 0}},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["align","align*","aligned","split"],props:{numArgs:0},handler:Ys,htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["gathered","gather","gather*"],props:{numArgs:0},handler(a){gc.has(a.envName)&&_a(a);var e={cols:[{type:"align",align:"c"}],addJot:!0,colSeparationType:"gather",autoTag:Fr(a.envName),emptySingleRow:!0,leqno:a.parser.settings.leqno};return ct(a.parser,e,"display")},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["alignat","alignat*","alignedat"],props:{numArgs:1},handler:Ys,htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["equation","equation*"],props:{numArgs:0},handler(a){_a(a);var e={autoTag:Fr(a.envName),emptySingleRow:!0,singleRow:!0,maxNumCols:1,leqno:a.parser.settings.leqno};return ct(a.parser,e,"display")},htmlBuilder:We,mathmlBuilder:Ve});He({type:"array",names:["CD"],props:{numArgs:0},handler(a){return _a(a),ec(a.parser)},htmlBuilder:We,mathmlBuilder:Ve});u("\\nonumber","\\gdef\\@eqnsw{0}");u("\\notag","\\nonumber");R({type:"text",names:["\\hline","\\hdashline"],numArgs:0,allowedInText:!0,allowedInMath:!0,handler(a,e){throw new _(a.funcName+" valid only within array environment")}});var On=Zs;R({type:"environment",names:["\\begin","\\end"],numArgs:1,argTypes:["text"],handler(a,e){var t=a.parser,r=a.funcName,n=e[0];if(n.type!=="ordgroup")throw new _("Invalid environment name",n);var s=Or(n,"Environment name should contain only text characters and spaces",!0);if(r==="\\begin"){if(!Object.prototype.hasOwnProperty.call(On,s))throw new _("No such environment: "+s,n);var o=On[s],h=t.parseArguments("\\begin{"+s+"}",o),c=h.args,m=h.optArgs,p={mode:t.mode,envName:s,parser:t},f=o.handler(p,c,m);t.expect("\\end",!1);var x=t.nextToken,b=G(t.parseFunction(),"environment");if(b.name!==s)throw new _("Mismatch: \\begin{"+s+"} matched by \\end{"+b.name+"}",x);return f}return{type:"environment",mode:t.mode,name:s,nameGroup:n}}});var bc=(a,e)=>{var t=a.font,r=e.withFont(t);return V(a.body,r)},wc=(a,e)=>{var t=a.font,r=e.withFont(t);return Y(a.body,r)},Ln={"\\Bbb":"\\mathbb","\\bold":"\\mathbf","\\frak":"\\mathfrak"};R({type:"font",names:["\\mathrm","\\mathit","\\mathbf","\\mathnormal","\\mathsfit","\\mathbb","\\mathcal","\\mathfrak","\\mathscr","\\mathsf","\\mathtt","\\Bbb","\\bold","\\frak"],numArgs:1,allowedInArgument:!0,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=Ht(e[0]),s=r in Ln?Ln[r]:r;return{type:"font",mode:t.mode,font:s.slice(1),body:n}},htmlBuilder:bc,mathmlBuilder:wc});R({type:"mclass",names:["\\boldsymbol","\\bm"],numArgs:1,handler:(a,e)=>{var t=a.parser,r=e[0];return{type:"mclass",mode:t.mode,mclass:Ta(r),body:[{type:"font",mode:t.mode,font:"boldsymbol",body:r}],isCharacterBox:Je(r)}}});R({type:"font",names:["\\rm","\\sf","\\tt","\\bf","\\it","\\cal"],numArgs:0,allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=a.breakOnTokenText,s=t.mode,o=t.parseExpression(!0,n);return{type:"font",mode:s,font:"math"+r.slice(1),body:{type:"ordgroup",mode:t.mode,body:o}}}});var yc=(a,e)=>{var t=e.style,r=t.fracNum(),n=t.fracDen(),s;s=e.havingStyle(r);var o=V(a.numer,s,e);if(a.continued){var h=8.5/e.fontMetrics().ptPerEm,c=3.5/e.fontMetrics().ptPerEm;o.height=o.height<h?h:o.height,o.depth=o.depth<c?c:o.depth}s=e.havingStyle(n);var m=V(a.denom,s,e),p,f,x;a.hasBarLine?(a.barSize?(f=re(a.barSize,e),p=Et("frac-line",e,f)):p=Et("frac-line",e),f=p.height,x=p.height):(p=null,f=0,x=e.fontMetrics().defaultRuleThickness);var b,y,k;t.size===j.DISPLAY.size?(b=e.fontMetrics().num1,f>0?y=3*x:y=7*x,k=e.fontMetrics().denom1):(f>0?(b=e.fontMetrics().num2,y=x):(b=e.fontMetrics().num3,y=3*x),k=e.fontMetrics().denom2);var S;if(p){var M=e.fontMetrics().axisHeight;b-o.depth-(M+.5*f)<y&&(b+=y-(b-o.depth-(M+.5*f))),M-.5*f-(m.height-k)<y&&(k+=y-(M-.5*f-(m.height-k)));var C=-(M-.5*f);S=X({positionType:"individualShift",children:[{type:"elem",elem:m,shift:k},{type:"elem",elem:p,shift:C},{type:"elem",elem:o,shift:-b}]})}else{var D=b-o.depth-(m.height-k);D<y&&(b+=.5*(y-D),k+=.5*(y-D)),S=X({positionType:"individualShift",children:[{type:"elem",elem:m,shift:k},{type:"elem",elem:o,shift:-b}]})}s=e.havingStyle(t),S.height*=s.sizeMultiplier/e.sizeMultiplier,S.depth*=s.sizeMultiplier/e.sizeMultiplier;var B;t.size===j.DISPLAY.size?B=e.fontMetrics().delim1:t.size===j.SCRIPTSCRIPT.size?B=e.havingStyle(j.SCRIPT).fontMetrics().delim2:B=e.fontMetrics().delim2;var P,L;return a.leftDelim==null?P=Wt(e,["mopen"]):P=fr(a.leftDelim,B,!0,e.havingStyle(t),a.mode,["mopen"]),a.continued?L=T([]):a.rightDelim==null?L=Wt(e,["mclose"]):L=fr(a.rightDelim,B,!0,e.havingStyle(t),a.mode,["mclose"]),T(["mord"].concat(s.sizingClasses(e)),[P,T(["mfrac"],[S]),L],e)},xc=(a,e)=>{var t=new z("mfrac",[Y(a.numer,e),Y(a.denom,e)]);if(!a.hasBarLine)t.setAttribute("linethickness","0px");else if(a.barSize){var r=re(a.barSize,e);t.setAttribute("linethickness",E(r))}if(a.leftDelim!=null||a.rightDelim!=null){var n=[];if(a.leftDelim!=null){var s=new z("mo",[new oe(a.leftDelim.replace("\\",""))]);s.setAttribute("fence","true"),n.push(s)}if(n.push(t),a.rightDelim!=null){var o=new z("mo",[new oe(a.rightDelim.replace("\\",""))]);o.setAttribute("fence","true"),n.push(o)}return Br(n)}return t},Qs=(a,e)=>{if(!e)return a;var t={type:"styling",mode:a.mode,style:e,body:[a]};return t};R({type:"genfrac",names:["\\cfrac","\\dfrac","\\frac","\\tfrac","\\dbinom","\\binom","\\tbinom","\\\\atopfrac","\\\\bracefrac","\\\\brackfrac"],numArgs:2,allowedInArgument:!0,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=e[0],s=e[1],o,h=null,c=null;switch(r){case"\\cfrac":case"\\dfrac":case"\\frac":case"\\tfrac":o=!0;break;case"\\\\atopfrac":o=!1;break;case"\\dbinom":case"\\binom":case"\\tbinom":o=!1,h="(",c=")";break;case"\\\\bracefrac":o=!1,h="\\{",c="\\}";break;case"\\\\brackfrac":o=!1,h="[",c="]";break;default:throw new Error("Unrecognized genfrac command")}var m=r==="\\cfrac",p=null;return m||r.startsWith("\\d")?p="display":r.startsWith("\\t")&&(p="text"),Qs({type:"genfrac",mode:t.mode,numer:n,denom:s,continued:m,hasBarLine:o,leftDelim:h,rightDelim:c,barSize:null},p)},htmlBuilder:yc,mathmlBuilder:xc});R({type:"infix",names:["\\over","\\choose","\\atop","\\brace","\\brack"],numArgs:0,infix:!0,handler(a){var e=a.parser,t=a.funcName,r=a.token,n;switch(t){case"\\over":n="\\frac";break;case"\\choose":n="\\binom";break;case"\\atop":n="\\\\atopfrac";break;case"\\brace":n="\\\\bracefrac";break;case"\\brack":n="\\\\brackfrac";break;default:throw new Error("Unrecognized infix genfrac command")}return{type:"infix",mode:e.mode,replaceWith:n,token:r}}});var Fn=["display","text","script","scriptscript"],jn=function(e){var t=null;return e.length>0&&(t=e,t=t==="."?null:t),t};R({type:"genfrac",names:["\\genfrac"],numArgs:6,allowedInArgument:!0,argTypes:["math","math","size","text","math","math"],handler(a,e){var t=a.parser,r=e[4],n=e[5],s=Ht(e[0]),o=s.type==="atom"&&s.family==="open"?jn(s.text):null,h=Ht(e[1]),c=h.type==="atom"&&h.family==="close"?jn(h.text):null,m=G(e[2],"size"),p,f=null;m.isBlank?p=!0:(f=m.value,p=f.number>0);var x=null,b=e[3];if(b.type==="ordgroup"){if(b.body.length>0){var y=G(b.body[0],"textord");x=Fn[Number(y.text)]}}else b=G(b,"textord"),x=Fn[Number(b.text)];return Qs({type:"genfrac",mode:t.mode,numer:r,denom:n,continued:!1,hasBarLine:p,barSize:f,leftDelim:o,rightDelim:c},x)}});R({type:"infix",names:["\\above"],numArgs:1,argTypes:["size"],infix:!0,handler(a,e){var t=a.parser;a.funcName;var r=a.token;return{type:"infix",mode:t.mode,replaceWith:"\\\\abovefrac",size:G(e[0],"size").value,token:r}}});R({type:"genfrac",names:["\\\\abovefrac"],numArgs:3,argTypes:["math","size","math"],handler:(a,e)=>{var t=a.parser;a.funcName;var r=e[0],n=G(e[1],"infix").size;if(!n)throw new Error("\\\\abovefrac expected size, but got "+String(n));var s=e[2],o=n.number>0;return{type:"genfrac",mode:t.mode,numer:r,denom:s,continued:!1,hasBarLine:o,barSize:n,leftDelim:null,rightDelim:null}}});var Js=(a,e)=>{var t=e.style,r,n;a.type==="supsub"?(r=a.sup?V(a.sup,e.havingStyle(t.sup()),e):V(a.sub,e.havingStyle(t.sub()),e),n=G(a.base,"horizBrace")):n=G(a,"horizBrace");var s=V(n.base,e.havingBaseStyle(j.DISPLAY)),o=ka(n,e),h;if(n.isOver?h=X({positionType:"firstBaseline",children:[{type:"elem",elem:s},{type:"kern",size:.1},{type:"elem",elem:o,wrapperClasses:["svg-align"]}]}):h=X({positionType:"bottom",positionData:s.depth+.1+o.height,children:[{type:"elem",elem:o,wrapperClasses:["svg-align"]},{type:"kern",size:.1},{type:"elem",elem:s}]}),r){var c=T(["minner",n.isOver?"mover":"munder"],[h],e);n.isOver?h=X({positionType:"firstBaseline",children:[{type:"elem",elem:c},{type:"kern",size:.2},{type:"elem",elem:r}]}):h=X({positionType:"bottom",positionData:c.depth+.2+r.height+r.depth,children:[{type:"elem",elem:r},{type:"kern",size:.2},{type:"elem",elem:c}]})}return T(["minner",n.isOver?"mover":"munder"],[h],e)},kc=(a,e)=>{var t=xa(a.label);return new z(a.isOver?"mover":"munder",[Y(a.base,e),t])};R({type:"horizBrace",names:["\\overbrace","\\underbrace","\\overbracket","\\underbracket"],numArgs:1,handler(a,e){var t=a.parser,r=a.funcName;return{type:"horizBrace",mode:t.mode,label:r,isOver:r.includes("\\over"),base:e[0]}},htmlBuilder:Js,mathmlBuilder:kc});R({type:"href",names:["\\href"],numArgs:2,argTypes:["url","original"],allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=e[1],n=G(e[0],"url").url;return t.settings.isTrusted({command:"\\href",url:n})?{type:"href",mode:t.mode,href:n,body:ie(r)}:t.formatUnsupportedCmd("\\href")},htmlBuilder:(a,e)=>{var t=ue(a.body,e,!1);return Ah(a.href,[],t,e)},mathmlBuilder:(a,e)=>{var t=ht(a.body,e);return t instanceof z||(t=new z("mrow",[t])),t.setAttribute("href",a.href),t}});R({type:"href",names:["\\url"],numArgs:1,argTypes:["url"],allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=G(e[0],"url").url;if(!t.settings.isTrusted({command:"\\url",url:r}))return t.formatUnsupportedCmd("\\url");for(var n=[],s=0;s<r.length;s++){var o=r[s];o==="~"&&(o="\\textasciitilde"),n.push({type:"textord",mode:"text",text:o})}var h={type:"text",mode:t.mode,font:"\\texttt",body:n};return{type:"href",mode:t.mode,href:r,body:ie(h)}}});R({type:"hbox",names:["\\hbox"],numArgs:1,argTypes:["text"],allowedInText:!0,primitive:!0,handler(a,e){var t=a.parser;return{type:"hbox",mode:t.mode,body:ie(e[0])}},htmlBuilder(a,e){var t=ue(a.body,e.withFont(""),!1);return tt(t)},mathmlBuilder(a,e){return new z("mrow",ze(a.body,e.withFont("")))}});R({type:"html",names:["\\htmlClass","\\htmlId","\\htmlStyle","\\htmlData"],numArgs:2,argTypes:["raw","original"],allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=a.funcName;a.token;var n=G(e[0],"raw").string,s=e[1];t.settings.strict&&t.settings.reportNonstrict("htmlExtension","HTML extension is disabled on strict mode");var o,h={};switch(r){case"\\htmlClass":h.class=n,o={command:"\\htmlClass",class:n};break;case"\\htmlId":h.id=n,o={command:"\\htmlId",id:n};break;case"\\htmlStyle":h.style=n,o={command:"\\htmlStyle",style:n};break;case"\\htmlData":{for(var c="{,}",m=[],p="",f=0;f<n.length;f++)n.startsWith(c,f)?(p+=",",f+=c.length-1):n[f]===","?(m.push(p),p=""):p+=n[f];m.push(p);for(var x=0;x<m.length;x++){var b=m[x],y=b.indexOf("=");if(y<0)throw new _("\\htmlData key/value '"+b+"' missing equals sign");var k=b.slice(0,y),S=b.slice(y+1);h["data-"+k.trim()]=S}o={command:"\\htmlData",attributes:h};break}default:throw new Error("Unrecognized html command")}return t.settings.isTrusted(o)?{type:"html",mode:t.mode,attributes:h,body:ie(s)}:t.formatUnsupportedCmd(r)},htmlBuilder:(a,e)=>{var t=ue(a.body,e,!1),r=["enclosing"];a.attributes.class&&r.push(...a.attributes.class.trim().split(/\s+/));var n=T(r,t,e);for(var s of Object.entries(a.attributes)){var o=s[0],h=s[1];o!=="class"&&n.setAttribute(o,h)}return n},mathmlBuilder:(a,e)=>ht(a.body,e)});R({type:"htmlmathml",names:["\\html@mathml"],numArgs:2,allowedInArgument:!0,allowedInText:!0,handler:(a,e)=>{var t=a.parser;return{type:"htmlmathml",mode:t.mode,html:ie(e[0]),mathml:ie(e[1])}},htmlBuilder:(a,e)=>{var t=ue(a.html,e,!1);return tt(t)},mathmlBuilder:(a,e)=>ht(a.mathml,e)});var Wa=function(e){if(/^[-+]? *(\d+(\.\d*)?|\.\d+)$/.test(e))return{number:+e,unit:"bp"};var t=/([-+]?) *(\d+(?:\.\d*)?|\.\d+) *([a-z]{2})/.exec(e);if(!t)throw new _("Invalid size: '"+e+"' in \\includegraphics");var r={number:+(t[1]+t[2]),unit:t[3]};if(!ks(r))throw new _("Invalid unit: '"+r.unit+"' in \\includegraphics.");return r};R({type:"includegraphics",names:["\\includegraphics"],numArgs:1,numOptionalArgs:1,argTypes:["raw","url"],allowedInText:!1,handler:(a,e,t)=>{var r=a.parser,n={number:0,unit:"em"},s={number:.9,unit:"em"},o={number:0,unit:"em"},h="";if(t[0])for(var c=G(t[0],"raw").string,m=c.split(","),p=0;p<m.length;p++){var f=m[p].split("=");if(f.length===2){var x=f[1].trim();switch(f[0].trim()){case"alt":h=x;break;case"width":n=Wa(x);break;case"height":s=Wa(x);break;case"totalheight":o=Wa(x);break;default:throw new _("Invalid key: '"+f[0]+"' in \\includegraphics.")}}}var b=G(e[0],"url").url;return h===""&&(h=b,h=h.replace(/^.*[\\/]/,""),h=h.substring(0,h.lastIndexOf("."))),r.settings.isTrusted({command:"\\includegraphics",url:b})?{type:"includegraphics",mode:r.mode,alt:h,width:n,height:s,totalheight:o,src:b}:r.formatUnsupportedCmd("\\includegraphics")},htmlBuilder:(a,e)=>{var t=re(a.height,e),r=0;a.totalheight.number>0&&(r=re(a.totalheight,e)-t);var n=0;a.width.number>0&&(n=re(a.width,e));var s={height:E(t+r)};n>0&&(s.width=E(n)),r>0&&(s.verticalAlign=E(-r));var o=new uh(a.src,a.alt,s);return o.height=t,o.depth=r,o},mathmlBuilder:(a,e)=>{var t=new z("mglyph",[]);t.setAttribute("alt",a.alt);var r=re(a.height,e),n=0;if(a.totalheight.number>0&&(n=re(a.totalheight,e)-r,t.setAttribute("valign",E(-n))),t.setAttribute("height",E(r+n)),a.width.number>0){var s=re(a.width,e);t.setAttribute("width",E(s))}return t.setAttribute("src",a.src),t}});R({type:"kern",names:["\\kern","\\mkern","\\hskip","\\mskip"],numArgs:1,argTypes:["size"],primitive:!0,allowedInText:!0,handler(a,e){var t=a.parser,r=a.funcName,n=G(e[0],"size");if(t.settings.strict){var s=r[1]==="m",o=n.value.unit==="mu";s?(o||t.settings.reportNonstrict("mathVsTextUnits","LaTeX's "+r+" supports only mu units, "+("not "+n.value.unit+" units")),t.mode!=="math"&&t.settings.reportNonstrict("mathVsTextUnits","LaTeX's "+r+" works only in math mode")):o&&t.settings.reportNonstrict("mathVsTextUnits","LaTeX's "+r+" doesn't support mu units")}return{type:"kern",mode:t.mode,dimension:n.value}},htmlBuilder(a,e){return zs(a.dimension,e)},mathmlBuilder(a,e){var t=re(a.dimension,e);return new Is(t)}});R({type:"lap",names:["\\mathllap","\\mathrlap","\\mathclap"],numArgs:1,allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=e[0];return{type:"lap",mode:t.mode,alignment:r.slice(5),body:n}},htmlBuilder:(a,e)=>{var t;a.alignment==="clap"?(t=T([],[V(a.body,e)]),t=T(["katex-inner"],[t],e)):t=T(["katex-inner"],[V(a.body,e)]);var r=T(["katex-fix"],[]),n=T([a.alignment],[t,r],e),s=T(["katex-strut"]);return s.style.height=E(n.height+n.depth),n.depth&&(s.style.verticalAlign=E(-n.depth)),n.children.unshift(s),n=T(["katex-thinbox"],[n],e),T(["mord","katex-vbox"],[n],e)},mathmlBuilder:(a,e)=>{var t=new z("mpadded",[Y(a.body,e)]);if(a.alignment!=="rlap"){var r=a.alignment==="llap"?"-1":"-0.5";t.setAttribute("lspace",r+"width")}return t.setAttribute("width","0px"),t}});R({type:"styling",names:["\\(","$"],numArgs:0,allowedInText:!0,allowedInMath:!1,handler(a,e){var t=a.funcName,r=a.parser,n=r.mode;r.switchMode("math");var s=t==="\\("?"\\)":"$",o=r.parseExpression(!1,s);return r.expect(s),r.switchMode(n),{type:"styling",mode:r.mode,style:"text",resetFont:!0,body:o}}});R({type:"text",names:["\\)","\\]"],numArgs:0,allowedInText:!0,allowedInMath:!1,handler(a,e){throw new _("Mismatched "+a.funcName)}});var Nn=(a,e)=>{switch(e.style.size){case j.DISPLAY.size:return a.display;case j.TEXT.size:return a.text;case j.SCRIPT.size:return a.script;case j.SCRIPTSCRIPT.size:return a.scriptscript;default:return a.text}};R({type:"mathchoice",names:["\\mathchoice"],numArgs:4,primitive:!0,handler:(a,e)=>{var t=a.parser;return{type:"mathchoice",mode:t.mode,display:ie(e[0]),text:ie(e[1]),script:ie(e[2]),scriptscript:ie(e[3])}},htmlBuilder:(a,e)=>{var t=Nn(a,e),r=ue(t,e,!1);return tt(r)},mathmlBuilder:(a,e)=>{var t=Nn(a,e);return ht(t,e)}});var ei=(a,e,t,r,n,s,o)=>{a=T([],[a]);var h=t&&Je(t),c,m;if(e){var p=V(e,r.havingStyle(n.sup()),r);m={elem:p,kern:Math.max(r.fontMetrics().bigOpSpacing1,r.fontMetrics().bigOpSpacing3-p.depth)}}if(t){var f=V(t,r.havingStyle(n.sub()),r);c={elem:f,kern:Math.max(r.fontMetrics().bigOpSpacing2,r.fontMetrics().bigOpSpacing4-f.height)}}var x;if(m&&c){var b=r.fontMetrics().bigOpSpacing5+c.elem.height+c.elem.depth+c.kern+a.depth+o;x=X({positionType:"bottom",positionData:b,children:[{type:"kern",size:r.fontMetrics().bigOpSpacing5},{type:"elem",elem:c.elem,marginLeft:E(-s)},{type:"kern",size:c.kern},{type:"elem",elem:a},{type:"kern",size:m.kern},{type:"elem",elem:m.elem,marginLeft:E(s)},{type:"kern",size:r.fontMetrics().bigOpSpacing5}]})}else if(c){var y=a.height-o;x=X({positionType:"top",positionData:y,children:[{type:"kern",size:r.fontMetrics().bigOpSpacing5},{type:"elem",elem:c.elem,marginLeft:E(-s)},{type:"kern",size:c.kern},{type:"elem",elem:a}]})}else if(m){var k=a.depth+o;x=X({positionType:"bottom",positionData:k,children:[{type:"elem",elem:a},{type:"kern",size:m.kern},{type:"elem",elem:m.elem,marginLeft:E(s)},{type:"kern",size:r.fontMetrics().bigOpSpacing5}]})}else return a;var S=[x];if(c&&s!==0&&!h){var D=T(["mspace"],[],r);D.style.marginRight=E(s),S.unshift(D)}return T(["mop","op-limits"],S,r)},ti=new Set(["\\smallint"]),ai=(a,e)=>{var t,r,n=!1,s;a.type==="supsub"?(t=a.sup,r=a.sub,s=G(a.base,"op"),n=!0):s=G(a,"op");var o=e.style,h=!1;o.size===j.DISPLAY.size&&s.symbol&&!ti.has(s.name)&&(h=!0);var c,m;if(s.symbol){var p=h?"Size2-Regular":"Size1-Regular",f="";if((s.name==="\\oiint"||s.name==="\\oiiint")&&(f=s.name.slice(1),s.name=f==="oiint"?"\\iint":"\\iiint"),c=ve(s.name,p,"math",e,["mop","op-symbol",h?"large-op":"small-op"]),m=c.italic,f.length>0){var x=Ds(f+"Size"+(h?"2":"1"),e);c=X({positionType:"individualShift",children:[{type:"elem",elem:c,shift:0},{type:"elem",elem:x,shift:h?.08:0}]}),s.name="\\"+f,c.classes.unshift("mop"),c.italic=m}}else if(s.body){var b=ue(s.body,e,!0);b.length===1&&b[0]instanceof Me?(c=b[0],c.classes[0]="mop"):c=T(["mop"],b,e)}else{for(var y=[],k=1;k<s.name.length;k++)y.push(Ir(s.name[k],s.mode,e));c=T(["mop"],y,e)}var S=0,D=0;if((c instanceof Me||s.name==="\\oiint"||s.name==="\\oiiint")&&!s.suppressBaseShift){var M;S=(c.height-c.depth)/2-e.fontMetrics().axisHeight,D=(M=c.italic)!=null?M:0}return n?ei(c,t,r,e,o,D,S):(S&&(c.style.position="relative",c.style.top=E(S)),c)},Sc=(a,e)=>{var t;if(a.symbol)t=new z("mo",[$e(a.name,a.mode)]),ti.has(a.name)&&t.setAttribute("largeop","false");else if(a.body)t=new z("mo",ze(a.body,e));else{t=new z("mi",[new oe(a.name.slice(1))]);var r=new z("mo",[$e("⁡","text")]);a.parentIsSupSub?t=new z("mrow",[t,r]):t=$s([t,r])}return t},Ac={"∏":"\\prod","∐":"\\coprod","∑":"\\sum","⋀":"\\bigwedge","⋁":"\\bigvee","⋂":"\\bigcap","⋃":"\\bigcup","⨀":"\\bigodot","⨁":"\\bigoplus","⨂":"\\bigotimes","⨄":"\\biguplus","⨆":"\\bigsqcup"};R({type:"op",names:["\\coprod","\\bigvee","\\bigwedge","\\biguplus","\\bigcap","\\bigcup","\\intop","\\prod","\\sum","\\bigotimes","\\bigoplus","\\bigodot","\\bigsqcup","\\smallint","∏","∐","∑","⋀","⋁","⋂","⋃","⨀","⨁","⨂","⨄","⨆"],numArgs:0,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=r;return n.length===1&&(n=Ac[n]),{type:"op",mode:t.mode,limits:!0,parentIsSupSub:!1,symbol:!0,name:n}},htmlBuilder:ai,mathmlBuilder:Sc});R({type:"op",names:["\\mathop"],numArgs:1,primitive:!0,handler:(a,e)=>{var t=a.parser,r=e[0];return{type:"op",mode:t.mode,limits:!1,parentIsSupSub:!1,symbol:!1,body:ie(r)}}});var Tc={"∫":"\\int","∬":"\\iint","∭":"\\iiint","∮":"\\oint","∯":"\\oiint","∰":"\\oiiint"};R({type:"op",names:["\\arcsin","\\arccos","\\arctan","\\arctg","\\arcctg","\\arg","\\ch","\\cos","\\cosec","\\cosh","\\cot","\\cotg","\\coth","\\csc","\\ctg","\\cth","\\deg","\\dim","\\exp","\\hom","\\ker","\\lg","\\ln","\\log","\\sec","\\sin","\\sinh","\\sh","\\tan","\\tanh","\\tg","\\th"],numArgs:0,handler(a){var e=a.parser,t=a.funcName;return{type:"op",mode:e.mode,limits:!1,parentIsSupSub:!1,symbol:!1,name:t}}});R({type:"op",names:["\\det","\\gcd","\\inf","\\lim","\\max","\\min","\\Pr","\\sup"],numArgs:0,handler(a){var e=a.parser,t=a.funcName;return{type:"op",mode:e.mode,limits:!0,parentIsSupSub:!1,symbol:!1,name:t}}});R({type:"op",names:["\\int","\\iint","\\iiint","\\oint","\\oiint","\\oiiint","∫","∬","∭","∮","∯","∰"],numArgs:0,allowedInArgument:!0,handler(a){var e=a.parser,t=a.funcName,r=t;return r.length===1&&(r=Tc[r]),{type:"op",mode:e.mode,limits:!1,parentIsSupSub:!1,symbol:!0,name:r}}});var ri=(a,e)=>{var t,r,n=!1,s;a.type==="supsub"?(t=a.sup,r=a.sub,s=G(a.base,"operatorname"),n=!0):s=G(a,"operatorname");var o;if(s.body.length>0){for(var h=s.body.map(f=>{var x="text"in f?f.text:void 0;return typeof x=="string"?{type:"textord",mode:f.mode,text:x}:f}),c=ue(h,e.withFont("mathrm"),!0),m=0;m<c.length;m++){var p=c[m];p instanceof Me&&(p.text=p.text.replace(/\u2212/,"-").replace(/\u2217/,"*"))}o=T(["mop"],c,e)}else o=T(["mop"],[],e);return n?ei(o,t,r,e,e.style,0,0):o},Mc=(a,e)=>{for(var t=ze(a.body,e.withFont("mathrm")),r=!0,n=0;n<t.length;n++){var s=t[n];if(!(s instanceof Is))if(s instanceof z)switch(s.type){case"mi":case"mn":case"mspace":case"mtext":break;case"mo":{var o=s.children[0];s.children.length===1&&o instanceof oe?o.text=o.text.replace(/\u2212/,"-").replace(/\u2217/,"*"):r=!1;break}default:r=!1}else r=!1}if(r){var h=t.map(p=>p.toText()).join("");t=[new oe(h)]}var c=new z("mi",t);c.setAttribute("mathvariant","normal");var m=new z("mo",[$e("⁡","text")]);return a.parentIsSupSub?new z("mrow",[c,m]):$s([c,m])};R({type:"operatorname",names:["\\operatorname@","\\operatornamewithlimits"],numArgs:1,handler:(a,e)=>{var t=a.parser,r=a.funcName,n=e[0];return{type:"operatorname",mode:t.mode,body:ie(n),alwaysHandleSupSub:r==="\\operatornamewithlimits",limits:!1,parentIsSupSub:!1}},htmlBuilder:ri,mathmlBuilder:Mc});u("\\operatorname","\\@ifstar\\operatornamewithlimits\\operatorname@");kt({type:"ordgroup",htmlBuilder(a,e){return a.semisimple?tt(ue(a.body,e,!1)):T(["mord"],ue(a.body,e,!0),e)},mathmlBuilder(a,e){return ht(a.body,e,!0)}});R({type:"overline",names:["\\overline"],numArgs:1,handler(a,e){var t=a.parser,r=e[0];return{type:"overline",mode:t.mode,body:r}},htmlBuilder(a,e){var t=V(a.body,e.havingCrampedStyle()),r=Et("overline-line",e),n=e.fontMetrics().defaultRuleThickness,s=X({positionType:"firstBaseline",children:[{type:"elem",elem:t},{type:"kern",size:3*n},{type:"elem",elem:r},{type:"kern",size:n}]});return T(["mord","katex-overline"],[s],e)},mathmlBuilder(a,e){var t=new z("mo",[new oe("‾")]);t.setAttribute("stretchy","true");var r=new z("mover",[Y(a.body,e),t]);return r.setAttribute("accent","true"),r}});R({type:"phantom",names:["\\phantom"],numArgs:1,allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=e[0];return{type:"phantom",mode:t.mode,body:ie(r)}},htmlBuilder:(a,e)=>{var t=ue(a.body,e.withPhantom(),!1);return tt(t)},mathmlBuilder:(a,e)=>{var t=ze(a.body,e);return new z("mphantom",t)}});u("\\hphantom","\\smash{\\phantom{#1}}");R({type:"vphantom",names:["\\vphantom"],numArgs:1,allowedInText:!0,handler:(a,e)=>{var t=a.parser,r=e[0];return{type:"vphantom",mode:t.mode,body:r}},htmlBuilder:(a,e)=>{var t=T(["katex-inner"],[V(a.body,e.withPhantom())]),r=T(["katex-fix"],[]);return T(["mord","rlap"],[t,r],e)},mathmlBuilder:(a,e)=>{var t=ze(ie(a.body),e),r=new z("mphantom",t),n=new z("mpadded",[r]);return n.setAttribute("width","0px"),n}});R({type:"raisebox",names:["\\raisebox"],numArgs:2,argTypes:["size","hbox"],allowedInText:!0,handler(a,e){var t=a.parser,r=G(e[0],"size").value,n=e[1];return{type:"raisebox",mode:t.mode,dy:r,body:n}},htmlBuilder(a,e){var t=V(a.body,e),r=re(a.dy,e);return X({positionType:"shift",positionData:-r,children:[{type:"elem",elem:t}]})},mathmlBuilder(a,e){var t=new z("mpadded",[Y(a.body,e)]),r=a.dy.number+a.dy.unit;return t.setAttribute("voffset",r),t}});var ni=(a,e)=>{var t=a.parser;return{type:"reflectbox",mode:t.mode,body:e[0]}};R({type:"reflectbox",names:["\\reflectbox"],numArgs:1,argTypes:["hbox"],allowedInText:!0,handler:ni,htmlBuilder(a,e){return T(["mord","reflectbox"],[V(a.body,e)],e)},mathmlBuilder(a,e){return Y(a.body,e)}});R({type:"reflectbox",names:["\\mathreflectbox"],numArgs:1,argTypes:["math"],handler:ni});R({type:"internal",names:["\\relax"],numArgs:0,allowedInText:!0,allowedInArgument:!0,handler(a){var e=a.parser;return{type:"internal",mode:e.mode}}});R({type:"rule",names:["\\rule"],numArgs:2,numOptionalArgs:1,allowedInText:!0,allowedInMath:!0,argTypes:["size","size","size"],handler(a,e,t){var r=a.parser,n=t[0],s=G(e[0],"size"),o=G(e[1],"size");return{type:"rule",mode:r.mode,shift:n&&G(n,"size").value,width:s.value,height:o.value}},htmlBuilder(a,e){var t=T(["mord","katex-rule"],[],e),r=re(a.width,e),n=re(a.height,e),s=a.shift?re(a.shift,e):0;return t.style.borderRightWidth=E(r),t.style.borderTopWidth=E(n),t.style.bottom=E(s),t.width=r,t.height=n+s,t.depth=-s,t.maxFontSize=n*1.125*e.sizeMultiplier,t},mathmlBuilder(a,e){var t=re(a.width,e),r=re(a.height,e),n=a.shift?re(a.shift,e):0,s=e.color&&e.getColor()||"black",o=new z("mspace");o.setAttribute("mathbackground",s),o.setAttribute("width",E(t)),o.setAttribute("height",E(r));var h=new z("mpadded",[o]);return n>=0?h.setAttribute("height",E(n)):(h.setAttribute("height",E(n)),h.setAttribute("depth",E(-n))),h.setAttribute("voffset",E(n)),h}});function si(a,e,t){for(var r=ue(a,e,!1),n=e.sizeMultiplier/t.sizeMultiplier,s=0;s<r.length;s++){var o=r[s].classes.indexOf("katex-sizing");o<0?Array.prototype.push.apply(r[s].classes,e.sizingClasses(t)):r[s].classes[o+1]==="reset-size"+e.size&&(r[s].classes[o+1]="reset-size"+t.size),r[s].height*=n,r[s].depth*=n}return tt(r)}var Gn=["\\tiny","\\sixptsize","\\scriptsize","\\footnotesize","\\small","\\normalsize","\\large","\\Large","\\LARGE","\\huge","\\Huge"],_c=(a,e)=>{var t=e.havingSize(a.size);return si(a.body,t,e)};R({type:"sizing",names:Gn,numArgs:0,allowedInText:!0,handler:(a,e)=>{var t=a.breakOnTokenText,r=a.funcName,n=a.parser,s=n.parseExpression(!1,t);return{type:"sizing",mode:n.mode,size:Gn.indexOf(r)+1,body:s}},htmlBuilder:_c,mathmlBuilder:(a,e)=>{var t=e.havingSize(a.size),r=ze(a.body,t),n=new z("mstyle",r);return n.setAttribute("mathsize",E(t.sizeMultiplier)),n}});R({type:"smash",names:["\\smash"],numArgs:1,numOptionalArgs:1,allowedInText:!0,handler:(a,e,t)=>{var r=a.parser,n=!1,s=!1,o=t[0]&&G(t[0],"ordgroup");if(o)for(var h,c=0;c<o.body.length;++c){var m=o.body[c];if(h=Sa(m).text,h==="t")n=!0;else if(h==="b")s=!0;else{n=!1,s=!1;break}}else n=!0,s=!0;var p=e[0];return{type:"smash",mode:r.mode,body:p,smashHeight:n,smashDepth:s}},htmlBuilder:(a,e)=>{var t=T([],[V(a.body,e)]);if(!a.smashHeight&&!a.smashDepth)return t;if(a.smashHeight&&(t.height=0),a.smashDepth&&(t.depth=0),a.smashHeight&&a.smashDepth)return T(["mord","katex-smash"],[t],e);if(t.children)for(var r=0;r<t.children.length;r++)a.smashHeight&&(t.children[r].height=0),a.smashDepth&&(t.children[r].depth=0);var n=X({positionType:"firstBaseline",children:[{type:"elem",elem:t}]});return T(["mord"],[n],e)},mathmlBuilder:(a,e)=>{var t=new z("mpadded",[Y(a.body,e)]);return a.smashHeight&&t.setAttribute("height","0px"),a.smashDepth&&t.setAttribute("depth","0px"),t}});R({type:"sqrt",names:["\\sqrt"],numArgs:1,numOptionalArgs:1,handler(a,e,t){var r=a.parser,n=t[0],s=e[0];return{type:"sqrt",mode:r.mode,body:s,index:n}},htmlBuilder(a,e){var t=V(a.body,e.havingCrampedStyle());t.height===0&&(t.height=e.fontMetrics().xHeight),t=Dt(t,e);var r=e.fontMetrics(),n=r.defaultRuleThickness,s=n;e.style.id<j.TEXT.id&&(s=e.fontMetrics().xHeight);var o=n+s/4,h=t.height+t.depth+o+n,c=lc(h,e),m=c.span,p=c.ruleWidth,f=c.advanceWidth,x=m.height-p;x>t.height+t.depth+o&&(o=(o+x-t.height-t.depth)/2);var b=m.height-t.height-o-p;t.style.paddingLeft=E(f);var y=X({positionType:"firstBaseline",children:[{type:"elem",elem:t,wrapperClasses:["svg-align"]},{type:"kern",size:-(t.height+b)},{type:"elem",elem:m},{type:"kern",size:p}]});if(a.index){var k=e.havingStyle(j.SCRIPTSCRIPT),S=V(a.index,k,e),D=.6*(y.height-y.depth),M=X({positionType:"shift",positionData:-D,children:[{type:"elem",elem:S}]}),C=T(["katex-root"],[M]);return T(["mord","sqrt"],[C,y],e)}else return T(["mord","sqrt"],[y],e)},mathmlBuilder(a,e){var t=a.body,r=a.index;return r?new z("mroot",[Y(t,e),Y(r,e)]):new z("msqrt",[Y(t,e)])}});var gr={display:j.DISPLAY,text:j.TEXT,script:j.SCRIPT,scriptscript:j.SCRIPTSCRIPT};function zc(a){return a in gr}R({type:"styling",names:["\\displaystyle","\\textstyle","\\scriptstyle","\\scriptscriptstyle"],numArgs:0,allowedInText:!0,primitive:!0,handler(a,e){var t=a.breakOnTokenText,r=a.funcName,n=a.parser,s=n.parseExpression(!0,t),o=r.slice(1,r.length-5);if(!zc(o))throw new Error("Unknown style: "+o);return{type:"styling",mode:n.mode,style:o,body:s}},htmlBuilder(a,e){var t=gr[a.style],r=e.havingStyle(t);return a.resetFont&&(r=r.withFont("")),si(a.body,r,e)},mathmlBuilder(a,e){var t=gr[a.style],r=e.havingStyle(t);a.resetFont&&(r=r.withFont(""));var n=ze(a.body,r),s=new z("mstyle",n),o={display:["0","true"],text:["0","false"],script:["1","false"],scriptscript:["2","false"]},h=o[a.style];return s.setAttribute("scriptlevel",h[0]),s.setAttribute("displaystyle",h[1]),s}});var Ec=function(e,t){var r=e.base;if(r)if(r.type==="op"){var n=r.limits&&(t.style.size===j.DISPLAY.size||r.alwaysHandleSupSub);return n?ai:null}else if(r.type==="operatorname"){var s=r.alwaysHandleSupSub&&(t.style.size===j.DISPLAY.size||r.limits);return s?ri:null}else{if(r.type==="accent")return Je(r.base)?Os:null;if(r.type==="horizBrace"){var o=!e.sub;return o===r.isOver?Js:null}else return null}else return null};kt({type:"supsub",htmlBuilder(a,e){var t=Ec(a,e);if(t)return t(a,e);var r=a.base,n=a.sup,s=a.sub,o=V(r,e),h,c,m=e.fontMetrics(),p=0,f=0,x=r&&Je(r);if(n){var b=e.havingStyle(e.style.sup());h=V(n,b,e),x||(p=o.height-b.fontMetrics().supDrop*b.sizeMultiplier/e.sizeMultiplier)}if(s){var y=e.havingStyle(e.style.sub());c=V(s,y,e),x||(f=o.depth+y.fontMetrics().subDrop*y.sizeMultiplier/e.sizeMultiplier)}var k;e.style===j.DISPLAY?k=m.sup1:e.style.cramped?k=m.sup3:k=m.sup2;var S=e.sizeMultiplier,D=E(.5/m.ptPerEm/S),M=null;if(c){var C=a.base&&a.base.type==="op"&&a.base.name&&(a.base.name==="\\oiint"||a.base.name==="\\oiiint");if(o instanceof Me||C){var B;M=E(-((B=o.italic)!=null?B:0))}}var P;if(h&&c){p=Math.max(p,k,h.depth+.25*m.xHeight),f=Math.max(f,m.sub2);var L=m.defaultRuleThickness,N=4*L;if(p-h.depth-(c.height-f)<N){f=N-(p-h.depth)+c.height;var H=.8*m.xHeight-(p-h.depth);H>0&&(p+=H,f-=H)}var W=[{type:"elem",elem:c,shift:f,marginRight:D,marginLeft:M},{type:"elem",elem:h,shift:-p,marginRight:D}];P=X({positionType:"individualShift",children:W})}else if(c){f=Math.max(f,m.sub1,c.height-.8*m.xHeight);var Z=[{type:"elem",elem:c,marginLeft:M,marginRight:D}];P=X({positionType:"shift",positionData:f,children:Z})}else if(h)p=Math.max(p,k,h.depth+.25*m.xHeight),P=X({positionType:"shift",positionData:-p,children:[{type:"elem",elem:h,marginRight:D}]});else throw new Error("supsub must have either sup or sub.");var he=dr(o,"right")||"mord";return T([he],[o,T(["msupsub"],[P])],e)},mathmlBuilder(a,e){var t=!1,r,n;a.base&&a.base.type==="horizBrace"&&(n=!!a.sup,n===a.base.isOver&&(t=!0,r=a.base.isOver)),a.base&&(a.base.type==="op"||a.base.type==="operatorname")&&(a.base.parentIsSupSub=!0);var s=[Y(a.base,e)];a.sub&&s.push(Y(a.sub,e)),a.sup&&s.push(Y(a.sup,e));var o;if(t)o=r?"mover":"munder";else if(a.sub)if(a.sup){var m=a.base;m&&m.type==="op"&&m.limits&&e.style===j.DISPLAY||m&&m.type==="operatorname"&&m.alwaysHandleSupSub&&(e.style===j.DISPLAY||m.limits)?o="munderover":o="msubsup"}else{var c=a.base;c&&c.type==="op"&&c.limits&&(e.style===j.DISPLAY||c.alwaysHandleSupSub)||c&&c.type==="operatorname"&&c.alwaysHandleSupSub&&(c.limits||e.style===j.DISPLAY)?o="munder":o="msub"}else{var h=a.base;h&&h.type==="op"&&h.limits&&(e.style===j.DISPLAY||h.alwaysHandleSupSub)||h&&h.type==="operatorname"&&h.alwaysHandleSupSub&&(h.limits||e.style===j.DISPLAY)?o="mover":o="msup"}return new z(o,s)}});kt({type:"atom",htmlBuilder(a,e){return Ir(a.text,a.mode,e,["m"+a.family])},mathmlBuilder(a,e){var t=new z("mo",[$e(a.text,a.mode)]);if(a.family==="bin"){var r=qr(a,e);r==="bold-italic"&&t.setAttribute("mathvariant",r)}else a.family==="punct"?t.setAttribute("separator","true"):(a.family==="open"||a.family==="close")&&t.setAttribute("stretchy","false");return t}});var ii={mi:"italic",mn:"normal",mtext:"normal"};kt({type:"mathord",htmlBuilder(a,e){return ya(a,e)},mathmlBuilder(a,e){var t=new z("mi",[$e(a.text,a.mode,e)]),r=qr(a,e)||"italic";return r!==ii[t.type]&&t.setAttribute("mathvariant",r),t}});kt({type:"textord",htmlBuilder(a,e){return ya(a,e)},mathmlBuilder(a,e){var t=$e(a.text,a.mode,e),r=qr(a,e)||"normal",n;return a.mode==="text"?n=new z("mtext",[t]):/[0-9]/.test(a.text)?n=new z("mn",[t]):a.text==="\\prime"?n=new z("mo",[t]):n=new z("mi",[t]),r!==ii[n.type]&&n.setAttribute("mathvariant",r),n}});var Hn=new Map([["\\nobreak","nobreak"],["\\allowbreak","allowbreak"]]),Wn=new Map([[" ",{}],["\\ ",{}],["~",{className:"nobreak"}],["\\space",{}],["\\nobreakspace",{className:"nobreak"}]]);kt({type:"spacing",htmlBuilder(a,e){var t=Wn.get(a.text),r=Hn.get(a.text);if(t){var n=t.className||"";if(a.mode==="text"){var s=ya(a,e);return s.classes.push(n),s}else return T(["mspace",n],[Ir(a.text,a.mode,e)],e)}else{if(r)return T(["mspace",r],[],e);throw new _('Unknown type of space "'+a.text+'"')}},mathmlBuilder(a,e){var t;if(Wn.has(a.text))t=new z("mtext",[new oe(" ")]);else{if(Hn.has(a.text))return new z("mspace");throw new _('Unknown type of space "'+a.text+'"')}return t}});var Vn=()=>{var a=new z("mtd",[]);return a.setAttribute("width","50%"),a};kt({type:"tag",mathmlBuilder(a,e){var t=new z("mtable",[new z("mtr",[Vn(),new z("mtd",[ht(a.body,e)]),Vn(),new z("mtd",[ht(a.tag,e)])])]);return t.setAttribute("width","100%"),t}});var Un={"\\text":void 0,"\\textrm":"textrm","\\textsf":"textsf","\\texttt":"texttt","\\textnormal":"textrm"},Xn={"\\textbf":"textbf","\\textmd":"textmd"},Dc={"\\textit":"textit","\\textup":"textup"},Zn=(a,e)=>{var t=a.font;if(t){if(Un[t])return e.withTextFontFamily(Un[t]);if(Xn[t])return e.withTextFontWeight(Xn[t]);if(t==="\\emph")return e.fontShape==="textit"?e.withTextFontShape("textup"):e.withTextFontShape("textit")}else return e;return e.withTextFontShape(Dc[t])};R({type:"text",names:["\\text","\\textrm","\\textsf","\\texttt","\\textnormal","\\textbf","\\textmd","\\textit","\\textup","\\emph"],numArgs:1,argTypes:["text"],allowedInArgument:!0,allowedInText:!0,handler(a,e){var t=a.parser,r=a.funcName,n=e[0];return{type:"text",mode:t.mode,body:ie(n),font:r}},htmlBuilder(a,e){var t=Zn(a,e),r=ue(a.body,t,!0);return T(["mord","text"],r,t)},mathmlBuilder(a,e){var t=Zn(a,e);return ht(a.body,t)}});R({type:"underline",names:["\\underline"],numArgs:1,allowedInText:!0,handler(a,e){var t=a.parser;return{type:"underline",mode:t.mode,body:e[0]}},htmlBuilder(a,e){var t=V(a.body,e),r=Et("underline-line",e),n=e.fontMetrics().defaultRuleThickness,s=X({positionType:"top",positionData:t.height,children:[{type:"kern",size:n},{type:"elem",elem:r},{type:"kern",size:3*n},{type:"elem",elem:t}]});return T(["mord","katex-underline"],[s],e)},mathmlBuilder(a,e){var t=new z("mo",[new oe("‾")]);t.setAttribute("stretchy","true");var r=new z("munder",[Y(a.body,e),t]);return r.setAttribute("accentunder","true"),r}});R({type:"vcenter",names:["\\vcenter"],numArgs:1,argTypes:["original"],allowedInText:!1,handler(a,e){var t=a.parser;return{type:"vcenter",mode:t.mode,body:e[0]}},htmlBuilder(a,e){var t=V(a.body,e),r=e.fontMetrics().axisHeight,n=.5*(t.height-r-(t.depth+r));return X({positionType:"shift",positionData:n,children:[{type:"elem",elem:t}]})},mathmlBuilder(a,e){var t=new z("mpadded",[Y(a.body,e)],["vcenter"]);return new z("mrow",[t])}});R({type:"verb",names:["\\verb"],numArgs:0,allowedInText:!0,handler(a,e,t){throw new _("\\verb ended by end of line instead of matching delimiter")},htmlBuilder(a,e){for(var t=Kn(a),r=[],n=e.havingStyle(e.style.text()),s=0;s<t.length;s++){var o=t[s];o==="~"&&(o="\\textasciitilde"),r.push(ve(o,"Typewriter-Regular",a.mode,n,["mord","texttt"]))}return T(["mord","text"].concat(n.sizingClasses(e)),_s(r),n)},mathmlBuilder(a,e){var t=new oe(Kn(a)),r=new z("mtext",[t]);return r.setAttribute("mathvariant","monospace"),r}});var Kn=a=>a.body.replace(/ /g,a.star?"␣":" "),st=Cs,oi=`[ \r
	]`,Cc="\\\\[a-zA-Z@]+",Rc="\\\\[^\uD800-\uDFFF]",$c="("+Cc+")"+oi+"*",Ic=`\\\\(
|[ \r	]+
?)[ \r	]*`,vr="[̀-ͯ]",Pc=new RegExp(vr+"+$"),Bc="("+oi+"+)|"+(Ic+"|")+"([!-\\[\\]-‧‪-퟿豈-￿]"+(vr+"*")+"|[\uD800-\uDBFF][\uDC00-\uDFFF]"+(vr+"*")+"|\\\\verb\\*([^]).*?\\4|\\\\verb([^*a-zA-Z]).*?\\5"+("|"+$c)+("|"+Rc+")");class Yn{constructor(e,t){this.input=void 0,this.settings=void 0,this.tokenRegex=void 0,this.catcodes=void 0,this.input=e,this.settings=t,this.tokenRegex=new RegExp(Bc,"g"),this.catcodes={"%":14,"~":13}}setCatcode(e,t){this.catcodes[e]=t}lex(){var e=this.input,t=this.tokenRegex.lastIndex;if(t===e.length)return new Te("EOF",new ke(this,t,t));var r=this.tokenRegex.exec(e);if(r===null||r.index!==t)throw new _("Unexpected character: '"+e[t]+"'",new Te(e[t],new ke(this,t,t+1)));var n=r[6]||r[3]||(r[2]?"\\ ":" ");if(this.catcodes[n]===14){var s=e.indexOf(`
`,this.tokenRegex.lastIndex);return s===-1?(this.tokenRegex.lastIndex=e.length,this.settings.reportNonstrict("commentAtEnd","% comment has no terminating newline; LaTeX would fail because of commenting the end of math mode (e.g. $)")):this.tokenRegex.lastIndex=s+1,this.lex()}return new Te(n,new ke(this,t,this.tokenRegex.lastIndex))}}class qc{constructor(e,t){e===void 0&&(e={}),t===void 0&&(t={}),this.current=void 0,this.builtins=void 0,this.undefStack=void 0,this.current=t,this.builtins=e,this.undefStack=[]}beginGroup(){this.undefStack.push({})}endGroup(){if(this.undefStack.length===0)throw new _("Unbalanced namespace destruction: attempt to pop global namespace; please report this as a bug");var e=this.undefStack.pop();for(var t of Object.keys(e))e[t]===void 0?delete this.current[t]:this.current[t]=e[t]}endGroups(){for(;this.undefStack.length>0;)this.endGroup()}has(e){return Object.prototype.hasOwnProperty.call(this.current,e)||Object.prototype.hasOwnProperty.call(this.builtins,e)}get(e){return Object.prototype.hasOwnProperty.call(this.current,e)?this.current[e]:Object.prototype.hasOwnProperty.call(this.builtins,e)?this.builtins[e]:void 0}set(e,t,r){if(r===void 0&&(r=!1),r){for(var n=0;n<this.undefStack.length;n++)delete this.undefStack[n][e];this.undefStack.length>0&&(this.undefStack[this.undefStack.length-1][e]=t)}else{var s=this.undefStack[this.undefStack.length-1];s&&!Object.prototype.hasOwnProperty.call(s,e)&&(s[e]=Object.prototype.hasOwnProperty.call(this.current,e)?this.current[e]:void 0)}t==null?delete this.current[e]:this.current[e]=t}}var Oc=Ks;u("\\noexpand",function(a){var e=a.popToken();return a.isExpandable(e.text)&&(e.noexpand=!0,e.treatAsRelax=!0),{tokens:[e],numArgs:0}});u("\\expandafter",function(a){var e=a.popToken();return a.expandOnce(!0),{tokens:[e],numArgs:0}});u("\\@firstoftwo",function(a){var e=a.consumeArgs(2);return{tokens:e[0],numArgs:0}});u("\\@secondoftwo",function(a){var e=a.consumeArgs(2);return{tokens:e[1],numArgs:0}});u("\\@ifnextchar",function(a){var e=a.consumeArgs(3);a.consumeSpaces();var t=a.future();return e[0].length===1&&e[0][0].text===t.text?{tokens:e[1],numArgs:0}:{tokens:e[2],numArgs:0}});u("\\@ifstar","\\@ifnextchar *{\\@firstoftwo{#1}}");u("\\TextOrMath",function(a){var e=a.consumeArgs(2);return a.mode==="text"?{tokens:e[0],numArgs:0}:{tokens:e[1],numArgs:0}});var Qn={0:0,1:1,2:2,3:3,4:4,5:5,6:6,7:7,8:8,9:9,a:10,A:10,b:11,B:11,c:12,C:12,d:13,D:13,e:14,E:14,f:15,F:15};u("\\char",function(a){var e=a.popToken(),t,r=0;if(e.text==="'")t=8,e=a.popToken();else if(e.text==='"')t=16,e=a.popToken();else if(e.text==="`")if(e=a.popToken(),e.text[0]==="\\")r=e.text.charCodeAt(1);else{if(e.text==="EOF")throw new _("\\char` missing argument");r=e.text.charCodeAt(0)}else t=10;if(t){if(r=Qn[e.text],r==null||r>=t)throw new _("Invalid base-"+t+" digit "+e.text);for(var n;(n=Qn[a.future().text])!=null&&n<t;)r*=t,r+=n,a.popToken()}return"\\@char{"+r+"}"});var Nr=(a,e,t,r)=>{var n=a.consumeArg().tokens;if(n.length!==1)throw new _("\\newcommand's first argument must be a macro name");var s=n[0].text,o=a.isDefined(s);if(o&&!e)throw new _("\\newcommand{"+s+"} attempting to redefine "+(s+"; use \\renewcommand"));if(!o&&!t)throw new _("\\renewcommand{"+s+"} when command "+s+" does not yet exist; use \\newcommand");var h=0;if(n=a.consumeArg().tokens,n.length===1&&n[0].text==="["){for(var c="",m=a.expandNextToken();m.text!=="]"&&m.text!=="EOF";)c+=m.text,m=a.expandNextToken();if(!c.match(/^\s*[0-9]+\s*$/))throw new _("Invalid number of arguments: "+c);h=parseInt(c),n=a.consumeArg().tokens}return o&&r||a.macros.set(s,{tokens:n,numArgs:h}),""};u("\\newcommand",a=>Nr(a,!1,!0,!1));u("\\renewcommand",a=>Nr(a,!0,!1,!1));u("\\providecommand",a=>Nr(a,!0,!0,!0));u("\\message",a=>{var e=a.consumeArgs(1)[0];return console.log(e.reverse().map(t=>t.text).join("")),""});u("\\errmessage",a=>{var e=a.consumeArgs(1)[0];return console.error(e.reverse().map(t=>t.text).join("")),""});u("\\show",a=>{var e=a.popToken(),t=e.text;return console.log(e,a.macros.get(t),st[t],ee.math[t],ee.text[t]),""});u("\\bgroup","{");u("\\egroup","}");u("~","\\nobreakspace");u("\\lq","`");u("\\rq","'");u("\\aa","\\r a");u("\\AA","\\r A");u("\\textcopyright","\\html@mathml{\\textcircled{c}}{\\char`©}");u("\\copyright","\\TextOrMath{\\textcopyright}{\\text{\\textcopyright}}");u("\\textregistered","\\html@mathml{\\textcircled{\\scriptsize R}}{\\char`®}");u("ℬ","\\mathscr{B}");u("ℰ","\\mathscr{E}");u("ℱ","\\mathscr{F}");u("ℋ","\\mathscr{H}");u("ℐ","\\mathscr{I}");u("ℒ","\\mathscr{L}");u("ℳ","\\mathscr{M}");u("ℛ","\\mathscr{R}");u("ℭ","\\mathfrak{C}");u("ℌ","\\mathfrak{H}");u("ℨ","\\mathfrak{Z}");u("\\Bbbk","\\Bbb{k}");u("\\llap","\\mathllap{\\textrm{#1}}");u("\\rlap","\\mathrlap{\\textrm{#1}}");u("\\clap","\\mathclap{\\textrm{#1}}");u("\\mathstrut","\\vphantom{(}");u("\\underbar","\\underline{\\text{#1}}");u("\\not",'\\html@mathml{\\mathrel{\\mathrlap\\@not}\\nobreak}{\\char"338}');u("\\neq","\\html@mathml{\\mathrel{\\not=}}{\\mathrel{\\char`≠}}");u("\\ne","\\neq");u("≠","\\neq");u("\\notin","\\html@mathml{\\mathrel{{\\in}\\mathllap{/\\mskip1mu}}}{\\mathrel{\\char`∉}}");u("∉","\\notin");u("≘","\\html@mathml{\\mathrel{=\\kern{-1em}\\raisebox{0.4em}{$\\scriptsize\\frown$}}}{\\mathrel{\\char`≘}}");u("≙","\\html@mathml{\\stackrel{\\tiny\\wedge}{=}}{\\mathrel{\\char`≘}}");u("≚","\\html@mathml{\\stackrel{\\tiny\\vee}{=}}{\\mathrel{\\char`≚}}");u("≛","\\html@mathml{\\stackrel{\\scriptsize\\star}{=}}{\\mathrel{\\char`≛}}");u("≝","\\html@mathml{\\stackrel{\\tiny\\mathrm{def}}{=}}{\\mathrel{\\char`≝}}");u("≞","\\html@mathml{\\stackrel{\\tiny\\mathrm{m}}{=}}{\\mathrel{\\char`≞}}");u("≟","\\html@mathml{\\stackrel{\\tiny?}{=}}{\\mathrel{\\char`≟}}");u("⟂","\\perp");u("‼","\\mathclose{!\\mkern-0.8mu!}");u("∌","\\notni");u("⌜","\\ulcorner");u("⌝","\\urcorner");u("⌞","\\llcorner");u("⌟","\\lrcorner");u("©","\\copyright");u("®","\\textregistered");u("\\ulcorner",'\\html@mathml{\\@ulcorner}{\\mathop{\\char"231c}}');u("\\urcorner",'\\html@mathml{\\@urcorner}{\\mathop{\\char"231d}}');u("\\llcorner",'\\html@mathml{\\@llcorner}{\\mathop{\\char"231e}}');u("\\lrcorner",'\\html@mathml{\\@lrcorner}{\\mathop{\\char"231f}}');u("\\vdots","{\\varvdots\\rule{0pt}{15pt}}");u("⋮","\\vdots");u("\\varGamma","\\mathit{\\Gamma}");u("\\varDelta","\\mathit{\\Delta}");u("\\varTheta","\\mathit{\\Theta}");u("\\varLambda","\\mathit{\\Lambda}");u("\\varXi","\\mathit{\\Xi}");u("\\varPi","\\mathit{\\Pi}");u("\\varSigma","\\mathit{\\Sigma}");u("\\varUpsilon","\\mathit{\\Upsilon}");u("\\varPhi","\\mathit{\\Phi}");u("\\varPsi","\\mathit{\\Psi}");u("\\varOmega","\\mathit{\\Omega}");u("\\substack","\\begin{subarray}{c}#1\\end{subarray}");u("\\colon","\\nobreak\\mskip2mu\\mathpunct{}\\mathchoice{\\mkern-3mu}{\\mkern-3mu}{}{}{:}\\mskip6mu\\relax");u("\\boxed","\\fbox{$\\displaystyle{#1}$}");u("\\iff","\\DOTSB\\;\\Longleftrightarrow\\;");u("\\implies","\\DOTSB\\;\\Longrightarrow\\;");u("\\impliedby","\\DOTSB\\;\\Longleftarrow\\;");u("\\dddot","{\\overset{\\raisebox{-0.1ex}{\\normalsize ...}}{#1}}");u("\\ddddot","{\\overset{\\raisebox{-0.1ex}{\\normalsize ....}}{#1}}");var Jn={",":"\\dotsc","\\not":"\\dotsb","+":"\\dotsb","=":"\\dotsb","<":"\\dotsb",">":"\\dotsb","-":"\\dotsb","*":"\\dotsb",":":"\\dotsb","\\DOTSB":"\\dotsb","\\coprod":"\\dotsb","\\bigvee":"\\dotsb","\\bigwedge":"\\dotsb","\\biguplus":"\\dotsb","\\bigcap":"\\dotsb","\\bigcup":"\\dotsb","\\prod":"\\dotsb","\\sum":"\\dotsb","\\bigotimes":"\\dotsb","\\bigoplus":"\\dotsb","\\bigodot":"\\dotsb","\\bigsqcup":"\\dotsb","\\And":"\\dotsb","\\longrightarrow":"\\dotsb","\\Longrightarrow":"\\dotsb","\\longleftarrow":"\\dotsb","\\Longleftarrow":"\\dotsb","\\longleftrightarrow":"\\dotsb","\\Longleftrightarrow":"\\dotsb","\\mapsto":"\\dotsb","\\longmapsto":"\\dotsb","\\hookrightarrow":"\\dotsb","\\doteq":"\\dotsb","\\mathbin":"\\dotsb","\\mathrel":"\\dotsb","\\relbar":"\\dotsb","\\Relbar":"\\dotsb","\\xrightarrow":"\\dotsb","\\xleftarrow":"\\dotsb","\\DOTSI":"\\dotsi","\\int":"\\dotsi","\\oint":"\\dotsi","\\iint":"\\dotsi","\\iiint":"\\dotsi","\\iiiint":"\\dotsi","\\idotsint":"\\dotsi","\\DOTSX":"\\dotsx"},Lc=new Set(["bin","rel"]);u("\\dots",function(a){var e="\\dotso",t=a.expandAfterFuture().text;return t in Jn?e=Jn[t]:(t.slice(0,4)==="\\not"||t in ee.math&&Lc.has(ee.math[t].group))&&(e="\\dotsb"),e});var Gr={")":!0,"]":!0,"\\rbrack":!0,"\\}":!0,"\\rbrace":!0,"\\rangle":!0,"\\rceil":!0,"\\rfloor":!0,"\\rgroup":!0,"\\rmoustache":!0,"\\right":!0,"\\bigr":!0,"\\biggr":!0,"\\Bigr":!0,"\\Biggr":!0,$:!0,";":!0,".":!0,",":!0};u("\\dotso",function(a){var e=a.future().text;return e in Gr?"\\ldots\\,":"\\ldots"});u("\\dotsc",function(a){var e=a.future().text;return e in Gr&&e!==","?"\\ldots\\,":"\\ldots"});u("\\cdots",function(a){var e=a.future().text;return e in Gr?"\\@cdots\\,":"\\@cdots"});u("\\dotsb","\\cdots");u("\\dotsm","\\cdots");u("\\dotsi","\\!\\cdots");u("\\dotsx","\\ldots\\,");u("\\DOTSI","\\relax");u("\\DOTSB","\\relax");u("\\DOTSX","\\relax");u("\\tmspace","\\TextOrMath{\\kern#1#3}{\\mskip#1#2}\\relax");u("\\,","\\tmspace+{3mu}{.1667em}");u("\\thinspace","\\,");u("\\>","\\mskip{4mu}");u("\\:","\\tmspace+{4mu}{.2222em}");u("\\medspace","\\:");u("\\;","\\tmspace+{5mu}{.2777em}");u("\\thickspace","\\;");u("\\!","\\tmspace-{3mu}{.1667em}");u("\\negthinspace","\\!");u("\\negmedspace","\\tmspace-{4mu}{.2222em}");u("\\negthickspace","\\tmspace-{5mu}{.277em}");u("\\enspace","\\kern.5em ");u("\\enskip","\\hskip.5em\\relax");u("\\quad","\\hskip1em\\relax");u("\\qquad","\\hskip2em\\relax");u("\\tag","\\@ifstar\\tag@literal\\tag@paren");u("\\tag@paren","\\tag@literal{({#1})}");u("\\tag@literal",a=>{if(a.macros.get("\\df@tag"))throw new _("Multiple \\tag");return"\\gdef\\df@tag{\\text{#1}}"});u("\\bmod","\\mathchoice{\\mskip1mu}{\\mskip1mu}{\\mskip5mu}{\\mskip5mu}\\mathbin{\\rm mod}\\mathchoice{\\mskip1mu}{\\mskip1mu}{\\mskip5mu}{\\mskip5mu}");u("\\pod","\\allowbreak\\mathchoice{\\mkern18mu}{\\mkern8mu}{\\mkern8mu}{\\mkern8mu}(#1)");u("\\pmod","\\pod{{\\rm mod}\\mkern6mu#1}");u("\\mod","\\allowbreak\\mathchoice{\\mkern18mu}{\\mkern12mu}{\\mkern12mu}{\\mkern12mu}{\\rm mod}\\,\\,#1");u("\\newline","\\\\\\relax");u("\\TeX","\\textrm{\\html@mathml{T\\kern-.1667em\\raisebox{-.5ex}{E}\\kern-.125emX}{TeX}}");var li=E(Ne["Main-Regular"][84][1]-.7*Ne["Main-Regular"][65][1]);u("\\LaTeX","\\textrm{\\html@mathml{"+("L\\kern-.36em\\raisebox{"+li+"}{\\scriptstyle A}")+"\\kern-.15em\\TeX}{LaTeX}}");u("\\KaTeX","\\textrm{\\html@mathml{"+("K\\kern-.17em\\raisebox{"+li+"}{\\scriptstyle A}")+"\\kern-.15em\\TeX}{KaTeX}}");u("\\hspace","\\@ifstar\\@hspacer\\@hspace");u("\\@hspace","\\hskip #1\\relax");u("\\@hspacer","\\rule{0pt}{0pt}\\hskip #1\\relax");u("\\ordinarycolon",":");u("\\vcentcolon","\\mathrel{\\mathop\\ordinarycolon}");u("\\dblcolon",'\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-.9mu}\\vcentcolon}}{\\mathop{\\char"2237}}');u("\\coloneqq",'\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}=}}{\\mathop{\\char"2254}}');u("\\Coloneqq",'\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}=}}{\\mathop{\\char"2237\\char"3d}}');u("\\coloneq",'\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}\\mathrel{-}}}{\\mathop{\\char"3a\\char"2212}}');u("\\Coloneq",'\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}\\mathrel{-}}}{\\mathop{\\char"2237\\char"2212}}');u("\\eqqcolon",'\\html@mathml{\\mathrel{=\\mathrel{\\mkern-1.2mu}\\vcentcolon}}{\\mathop{\\char"2255}}');u("\\Eqqcolon",'\\html@mathml{\\mathrel{=\\mathrel{\\mkern-1.2mu}\\dblcolon}}{\\mathop{\\char"3d\\char"2237}}');u("\\eqcolon",'\\html@mathml{\\mathrel{\\mathrel{-}\\mathrel{\\mkern-1.2mu}\\vcentcolon}}{\\mathop{\\char"2239}}');u("\\Eqcolon",'\\html@mathml{\\mathrel{\\mathrel{-}\\mathrel{\\mkern-1.2mu}\\dblcolon}}{\\mathop{\\char"2212\\char"2237}}');u("\\colonapprox",'\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}\\approx}}{\\mathop{\\char"3a\\char"2248}}');u("\\Colonapprox",'\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}\\approx}}{\\mathop{\\char"2237\\char"2248}}');u("\\colonsim",'\\html@mathml{\\mathrel{\\vcentcolon\\mathrel{\\mkern-1.2mu}\\sim}}{\\mathop{\\char"3a\\char"223c}}');u("\\Colonsim",'\\html@mathml{\\mathrel{\\dblcolon\\mathrel{\\mkern-1.2mu}\\sim}}{\\mathop{\\char"2237\\char"223c}}');u("∷","\\dblcolon");u("∹","\\eqcolon");u("≔","\\coloneqq");u("≕","\\eqqcolon");u("⩴","\\Coloneqq");u("\\ratio","\\vcentcolon");u("\\coloncolon","\\dblcolon");u("\\colonequals","\\coloneqq");u("\\coloncolonequals","\\Coloneqq");u("\\equalscolon","\\eqqcolon");u("\\equalscoloncolon","\\Eqqcolon");u("\\colonminus","\\coloneq");u("\\coloncolonminus","\\Coloneq");u("\\minuscolon","\\eqcolon");u("\\minuscoloncolon","\\Eqcolon");u("\\coloncolonapprox","\\Colonapprox");u("\\coloncolonsim","\\Colonsim");u("\\simcolon","\\mathrel{\\sim\\mathrel{\\mkern-1.2mu}\\vcentcolon}");u("\\simcoloncolon","\\mathrel{\\sim\\mathrel{\\mkern-1.2mu}\\dblcolon}");u("\\approxcolon","\\mathrel{\\approx\\mathrel{\\mkern-1.2mu}\\vcentcolon}");u("\\approxcoloncolon","\\mathrel{\\approx\\mathrel{\\mkern-1.2mu}\\dblcolon}");u("\\notni","\\html@mathml{\\not\\ni}{\\mathrel{\\char`∌}}");u("\\limsup","\\DOTSB\\operatorname*{lim\\,sup}");u("\\liminf","\\DOTSB\\operatorname*{lim\\,inf}");u("\\injlim","\\DOTSB\\operatorname*{inj\\,lim}");u("\\projlim","\\DOTSB\\operatorname*{proj\\,lim}");u("\\varlimsup","\\DOTSB\\operatorname*{\\overline{lim}}");u("\\varliminf","\\DOTSB\\operatorname*{\\underline{lim}}");u("\\varinjlim","\\DOTSB\\operatorname*{\\underrightarrow{lim}}");u("\\varprojlim","\\DOTSB\\operatorname*{\\underleftarrow{lim}}");u("\\gvertneqq","\\html@mathml{\\@gvertneqq}{≩}");u("\\lvertneqq","\\html@mathml{\\@lvertneqq}{≨}");u("\\ngeqq","\\html@mathml{\\@ngeqq}{≱}");u("\\ngeqslant","\\html@mathml{\\@ngeqslant}{≱}");u("\\nleqq","\\html@mathml{\\@nleqq}{≰}");u("\\nleqslant","\\html@mathml{\\@nleqslant}{≰}");u("\\nshortmid","\\html@mathml{\\@nshortmid}{∤}");u("\\nshortparallel","\\html@mathml{\\@nshortparallel}{∦}");u("\\nsubseteqq","\\html@mathml{\\@nsubseteqq}{⊈}");u("\\nsupseteqq","\\html@mathml{\\@nsupseteqq}{⊉}");u("\\varsubsetneq","\\html@mathml{\\@varsubsetneq}{⊊}");u("\\varsubsetneqq","\\html@mathml{\\@varsubsetneqq}{⫋}");u("\\varsupsetneq","\\html@mathml{\\@varsupsetneq}{⊋}");u("\\varsupsetneqq","\\html@mathml{\\@varsupsetneqq}{⫌}");u("\\imath","\\html@mathml{\\@imath}{ı}");u("\\jmath","\\html@mathml{\\@jmath}{ȷ}");u("\\llbracket","\\html@mathml{\\mathopen{[\\mkern-3.2mu[}}{\\mathopen{\\char`⟦}}");u("\\rrbracket","\\html@mathml{\\mathclose{]\\mkern-3.2mu]}}{\\mathclose{\\char`⟧}}");u("⟦","\\llbracket");u("⟧","\\rrbracket");u("\\lBrace","\\html@mathml{\\mathopen{\\{\\mkern-3.2mu[}}{\\mathopen{\\char`⦃}}");u("\\rBrace","\\html@mathml{\\mathclose{]\\mkern-3.2mu\\}}}{\\mathclose{\\char`⦄}}");u("↤","\\mapsfrom");u("\\mapsfrom","\\html@mathml{\\mathrel{\\mathreflectbox{\\mapsto}}}{\\mathrel{\\char`↤}}");u("⦃","\\lBrace");u("⦄","\\rBrace");u("\\minuso","\\mathbin{\\html@mathml{{\\mathrlap{\\mathchoice{\\kern{0.145em}}{\\kern{0.145em}}{\\kern{0.1015em}}{\\kern{0.0725em}}\\circ}{-}}}{\\char`⦵}}");u("⦵","\\minuso");u("\\darr","\\downarrow");u("\\dArr","\\Downarrow");u("\\Darr","\\Downarrow");u("\\lang","\\langle");u("\\rang","\\rangle");u("\\uarr","\\uparrow");u("\\uArr","\\Uparrow");u("\\Uarr","\\Uparrow");u("\\N","\\mathbb{N}");u("\\R","\\mathbb{R}");u("\\Z","\\mathbb{Z}");u("\\alef","\\aleph");u("\\alefsym","\\aleph");u("\\Alpha","\\mathrm{A}");u("\\Beta","\\mathrm{B}");u("\\bull","\\bullet");u("\\Chi","\\mathrm{X}");u("\\clubs","\\clubsuit");u("\\cnums","\\mathbb{C}");u("\\Complex","\\mathbb{C}");u("\\Dagger","\\ddagger");u("\\diamonds","\\diamondsuit");u("\\empty","\\emptyset");u("\\Epsilon","\\mathrm{E}");u("\\Eta","\\mathrm{H}");u("\\exist","\\exists");u("\\harr","\\leftrightarrow");u("\\hArr","\\Leftrightarrow");u("\\Harr","\\Leftrightarrow");u("\\hearts","\\heartsuit");u("\\image","\\Im");u("\\infin","\\infty");u("\\Iota","\\mathrm{I}");u("\\isin","\\in");u("\\Kappa","\\mathrm{K}");u("\\larr","\\leftarrow");u("\\lArr","\\Leftarrow");u("\\Larr","\\Leftarrow");u("\\lrarr","\\leftrightarrow");u("\\lrArr","\\Leftrightarrow");u("\\Lrarr","\\Leftrightarrow");u("\\Mu","\\mathrm{M}");u("\\natnums","\\mathbb{N}");u("\\Nu","\\mathrm{N}");u("\\Omicron","\\mathrm{O}");u("\\plusmn","\\pm");u("\\rarr","\\rightarrow");u("\\rArr","\\Rightarrow");u("\\Rarr","\\Rightarrow");u("\\real","\\Re");u("\\reals","\\mathbb{R}");u("\\Reals","\\mathbb{R}");u("\\Rho","\\mathrm{P}");u("\\sdot","\\cdot");u("\\sect","\\S");u("\\spades","\\spadesuit");u("\\sub","\\subset");u("\\sube","\\subseteq");u("\\supe","\\supseteq");u("\\Tau","\\mathrm{T}");u("\\thetasym","\\vartheta");u("\\weierp","\\wp");u("\\Zeta","\\mathrm{Z}");u("\\argmin","\\DOTSB\\operatorname*{arg\\,min}");u("\\argmax","\\DOTSB\\operatorname*{arg\\,max}");u("\\plim","\\DOTSB\\mathop{\\operatorname{plim}}\\limits");u("\\bra","\\mathinner{\\langle{#1}|}");u("\\ket","\\mathinner{|{#1}\\rangle}");u("\\braket","\\mathinner{\\langle{#1}\\rangle}");u("\\Bra","\\left\\langle#1\\right|");u("\\Ket","\\left|#1\\right\\rangle");var hi=a=>e=>{var t=e.consumeArg().tokens,r=e.consumeArg().tokens,n=e.consumeArg().tokens,s=e.consumeArg().tokens,o=e.macros.get("|"),h=e.macros.get("\\|");e.macros.beginGroup();var c=f=>x=>{a&&(x.macros.set("|",o),n.length&&x.macros.set("\\|",h));var b=f;if(!f&&n.length){var y=x.future();y.text==="|"&&(x.popToken(),b=!0)}return{tokens:b?n:r,numArgs:0}};e.macros.set("|",c(!1)),n.length&&e.macros.set("\\|",c(!0));var m=e.consumeArg().tokens,p=e.expandTokens([...s,...m,...t]);return e.macros.endGroup(),{tokens:p.reverse(),numArgs:0}};u("\\bra@ket",hi(!1));u("\\bra@set",hi(!0));u("\\Braket","\\bra@ket{\\left\\langle}{\\,\\middle\\vert\\,}{\\,\\middle\\vert\\,}{\\right\\rangle}");u("\\Set","\\bra@set{\\left\\{\\:}{\\;\\middle\\vert\\;}{\\;\\middle\\Vert\\;}{\\:\\right\\}}");u("\\set","\\bra@set{\\{\\,}{\\mid}{}{\\,\\}}");u("\\angln","{\\angl n}");u("\\blue","\\textcolor{##6495ed}{#1}");u("\\orange","\\textcolor{##ffa500}{#1}");u("\\pink","\\textcolor{##ff00af}{#1}");u("\\red","\\textcolor{##df0030}{#1}");u("\\green","\\textcolor{##28ae7b}{#1}");u("\\gray","\\textcolor{gray}{#1}");u("\\purple","\\textcolor{##9d38bd}{#1}");u("\\blueA","\\textcolor{##ccfaff}{#1}");u("\\blueB","\\textcolor{##80f6ff}{#1}");u("\\blueC","\\textcolor{##63d9ea}{#1}");u("\\blueD","\\textcolor{##11accd}{#1}");u("\\blueE","\\textcolor{##0c7f99}{#1}");u("\\tealA","\\textcolor{##94fff5}{#1}");u("\\tealB","\\textcolor{##26edd5}{#1}");u("\\tealC","\\textcolor{##01d1c1}{#1}");u("\\tealD","\\textcolor{##01a995}{#1}");u("\\tealE","\\textcolor{##208170}{#1}");u("\\greenA","\\textcolor{##b6ffb0}{#1}");u("\\greenB","\\textcolor{##8af281}{#1}");u("\\greenC","\\textcolor{##74cf70}{#1}");u("\\greenD","\\textcolor{##1fab54}{#1}");u("\\greenE","\\textcolor{##0d923f}{#1}");u("\\goldA","\\textcolor{##ffd0a9}{#1}");u("\\goldB","\\textcolor{##ffbb71}{#1}");u("\\goldC","\\textcolor{##ff9c39}{#1}");u("\\goldD","\\textcolor{##e07d10}{#1}");u("\\goldE","\\textcolor{##a75a05}{#1}");u("\\redA","\\textcolor{##fca9a9}{#1}");u("\\redB","\\textcolor{##ff8482}{#1}");u("\\redC","\\textcolor{##f9685d}{#1}");u("\\redD","\\textcolor{##e84d39}{#1}");u("\\redE","\\textcolor{##bc2612}{#1}");u("\\maroonA","\\textcolor{##ffbde0}{#1}");u("\\maroonB","\\textcolor{##ff92c6}{#1}");u("\\maroonC","\\textcolor{##ed5fa6}{#1}");u("\\maroonD","\\textcolor{##ca337c}{#1}");u("\\maroonE","\\textcolor{##9e034e}{#1}");u("\\purpleA","\\textcolor{##ddd7ff}{#1}");u("\\purpleB","\\textcolor{##c6b9fc}{#1}");u("\\purpleC","\\textcolor{##aa87ff}{#1}");u("\\purpleD","\\textcolor{##7854ab}{#1}");u("\\purpleE","\\textcolor{##543b78}{#1}");u("\\mintA","\\textcolor{##f5f9e8}{#1}");u("\\mintB","\\textcolor{##edf2df}{#1}");u("\\mintC","\\textcolor{##e0e5cc}{#1}");u("\\grayA","\\textcolor{##f6f7f7}{#1}");u("\\grayB","\\textcolor{##f0f1f2}{#1}");u("\\grayC","\\textcolor{##e3e5e6}{#1}");u("\\grayD","\\textcolor{##d6d8da}{#1}");u("\\grayE","\\textcolor{##babec2}{#1}");u("\\grayF","\\textcolor{##888d93}{#1}");u("\\grayG","\\textcolor{##626569}{#1}");u("\\grayH","\\textcolor{##3b3e40}{#1}");u("\\grayI","\\textcolor{##21242c}{#1}");u("\\kaBlue","\\textcolor{##314453}{#1}");u("\\kaGreen","\\textcolor{##71B307}{#1}");var ci={"^":!0,_:!0,"\\limits":!0,"\\nolimits":!0};class Fc{constructor(e,t,r){this.settings=void 0,this.expansionCount=void 0,this.lexer=void 0,this.macros=void 0,this.stack=void 0,this.mode=void 0,this.settings=t,this.expansionCount=0,this.feed(e),this.macros=new qc(Oc,t.macros),this.mode=r,this.stack=[]}feed(e){this.lexer=new Yn(e,this.settings)}switchMode(e){this.mode=e}beginGroup(){this.macros.beginGroup()}endGroup(){this.macros.endGroup()}endGroups(){this.macros.endGroups()}future(){return this.stack.length===0&&this.pushToken(this.lexer.lex()),this.stack[this.stack.length-1]}popToken(){return this.future(),this.stack.pop()}pushToken(e){this.stack.push(e)}pushTokens(e){this.stack.push(...e)}scanArgument(e){var t,r,n;if(e){if(this.consumeSpaces(),this.future().text!=="[")return null;t=this.popToken();var s=this.consumeArg(["]"]);n=s.tokens,r=s.end}else{var o=this.consumeArg();n=o.tokens,t=o.start,r=o.end}return this.pushToken(new Te("EOF",r.loc)),this.pushTokens(n),new Te("",ke.range(t,r))}consumeSpaces(){for(;;){var e=this.future();if(e.text===" ")this.stack.pop();else break}}consumeArg(e){var t=[],r=e&&e.length>0;r||this.consumeSpaces();var n=this.future(),s,o=0,h=0;do{if(s=this.popToken(),t.push(s),s.text==="{")++o;else if(s.text==="}"){if(--o,o===-1)throw new _("Extra }",s)}else if(s.text==="EOF")throw new _("Unexpected end of input in a macro argument, expected '"+(e&&r?e[h]:"}")+"'",s);if(e&&r)if((o===0||o===1&&e[h]==="{")&&s.text===e[h]){if(++h,h===e.length){t.splice(-h,h);break}}else h=0}while(o!==0||r);return n.text==="{"&&t[t.length-1].text==="}"&&(t.pop(),t.shift()),t.reverse(),{tokens:t,start:n,end:s}}consumeArgs(e,t){if(t){if(t.length!==e+1)throw new _("The length of delimiters doesn't match the number of args!");for(var r=t[0],n=0;n<r.length;n++){var s=this.popToken();if(r[n]!==s.text)throw new _("Use of the macro doesn't match its definition",s)}}for(var o=[],h=0;h<e;h++)o.push(this.consumeArg(t&&t[h+1]).tokens);return o}countExpansion(e){if(this.expansionCount+=e,this.expansionCount>this.settings.maxExpand)throw new _("Too many expansions: infinite loop or need to increase maxExpand setting")}expandOnce(e){var t=this.popToken(),r=t.text,n=t.noexpand?null:this._getExpansion(r);if(n==null||e&&n.unexpandable){if(e&&n==null&&r[0]==="\\"&&!this.isDefined(r))throw new _("Undefined control sequence: "+r);return this.pushToken(t),!1}this.countExpansion(1);var s=n.tokens,o=this.consumeArgs(n.numArgs,n.delimiters);if(n.numArgs){s=s.slice();for(var h=s.length-1;h>=0;--h){var c=s[h];if(c.text==="#"){if(h===0)throw new _("Incomplete placeholder at end of macro body",c);if(c=s[--h],c.text==="#")s.splice(h+1,1);else if(/^[1-9]$/.test(c.text))s.splice(h,2,...o[+c.text-1]);else throw new _("Not a valid argument number",c)}}}return this.pushTokens(s),s.length}expandAfterFuture(){return this.expandOnce(),this.future()}expandNextToken(){for(;;)if(this.expandOnce()===!1){var e=this.stack.pop();return e.treatAsRelax&&(e.text="\\relax"),e}}expandMacro(e){return this.macros.has(e)?this.expandTokens([new Te(e)]):void 0}expandTokens(e){var t=[],r=this.stack.length;for(this.pushTokens(e);this.stack.length>r;)if(this.expandOnce(!0)===!1){var n=this.stack.pop();n.treatAsRelax&&(n.noexpand=!1,n.treatAsRelax=!1),t.push(n)}return this.countExpansion(t.length),t}expandMacroAsText(e){var t=this.expandMacro(e);return t&&t.map(r=>r.text).join("")}_getExpansion(e){var t=this.macros.get(e);if(t==null)return t;if(e.length===1){var r=this.lexer.catcodes[e];if(r!=null&&r!==13)return}var n=typeof t=="function"?t(this):t;if(typeof n=="string"){var s=0;if(n.includes("#"))for(var o=n.replace(/##/g,"");o.includes("#"+(s+1));)++s;for(var h=new Yn(n,this.settings),c=[],m=h.lex();m.text!=="EOF";)c.push(m),m=h.lex();c.reverse();var p={tokens:c,numArgs:s};return p}return n}isDefined(e){return this.macros.has(e)||Object.prototype.hasOwnProperty.call(st,e)||Object.prototype.hasOwnProperty.call(ee.math,e)||Object.prototype.hasOwnProperty.call(ee.text,e)||Object.prototype.hasOwnProperty.call(ci,e)}isExpandable(e){var t=this.macros.get(e);return t!=null?typeof t=="string"||typeof t=="function"||!t.unexpandable:Object.prototype.hasOwnProperty.call(st,e)&&!st[e].primitive}}var es=/^[₊₋₌₍₎₀₁₂₃₄₅₆₇₈₉ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓᵦᵧᵨᵩᵪ]/,la=Object.freeze({"₊":"+","₋":"-","₌":"=","₍":"(","₎":")","₀":"0","₁":"1","₂":"2","₃":"3","₄":"4","₅":"5","₆":"6","₇":"7","₈":"8","₉":"9","ₐ":"a","ₑ":"e","ₕ":"h","ᵢ":"i","ⱼ":"j","ₖ":"k","ₗ":"l","ₘ":"m","ₙ":"n","ₒ":"o","ₚ":"p","ᵣ":"r","ₛ":"s","ₜ":"t","ᵤ":"u","ᵥ":"v","ₓ":"x","ᵦ":"β","ᵧ":"γ","ᵨ":"ρ","ᵩ":"ϕ","ᵪ":"χ","⁺":"+","⁻":"-","⁼":"=","⁽":"(","⁾":")","⁰":"0","¹":"1","²":"2","³":"3","⁴":"4","⁵":"5","⁶":"6","⁷":"7","⁸":"8","⁹":"9","ᴬ":"A","ᴮ":"B","ᴰ":"D","ᴱ":"E","ᴳ":"G","ᴴ":"H","ᴵ":"I","ᴶ":"J","ᴷ":"K","ᴸ":"L","ᴹ":"M","ᴺ":"N","ᴼ":"O","ᴾ":"P","ᴿ":"R","ᵀ":"T","ᵁ":"U","ⱽ":"V","ᵂ":"W","ᵃ":"a","ᵇ":"b","ᶜ":"c","ᵈ":"d","ᵉ":"e","ᶠ":"f","ᵍ":"g",ʰ:"h","ⁱ":"i",ʲ:"j","ᵏ":"k",ˡ:"l","ᵐ":"m",ⁿ:"n","ᵒ":"o","ᵖ":"p",ʳ:"r",ˢ:"s","ᵗ":"t","ᵘ":"u","ᵛ":"v",ʷ:"w",ˣ:"x",ʸ:"y","ᶻ":"z","ᵝ":"β","ᵞ":"γ","ᵟ":"δ","ᵠ":"ϕ","ᵡ":"χ","ᶿ":"θ"}),Va={"́":{text:"\\'",math:"\\acute"},"̀":{text:"\\`",math:"\\grave"},"̈":{text:'\\"',math:"\\ddot"},"̃":{text:"\\~",math:"\\tilde"},"̄":{text:"\\=",math:"\\bar"},"̆":{text:"\\u",math:"\\breve"},"̌":{text:"\\v",math:"\\check"},"̂":{text:"\\^",math:"\\hat"},"̇":{text:"\\.",math:"\\dot"},"̊":{text:"\\r",math:"\\mathring"},"̋":{text:"\\H"},"̧":{text:"\\c"}},ts={á:"á",à:"à",ä:"ä",ǟ:"ǟ",ã:"ã",ā:"ā",ă:"ă",ắ:"ắ",ằ:"ằ",ẵ:"ẵ",ǎ:"ǎ",â:"â",ấ:"ấ",ầ:"ầ",ẫ:"ẫ",ȧ:"ȧ",ǡ:"ǡ",å:"å",ǻ:"ǻ",ḃ:"ḃ",ć:"ć",ḉ:"ḉ",č:"č",ĉ:"ĉ",ċ:"ċ",ç:"ç",ď:"ď",ḋ:"ḋ",ḑ:"ḑ",é:"é",è:"è",ë:"ë",ẽ:"ẽ",ē:"ē",ḗ:"ḗ",ḕ:"ḕ",ĕ:"ĕ",ḝ:"ḝ",ě:"ě",ê:"ê",ế:"ế",ề:"ề",ễ:"ễ",ė:"ė",ȩ:"ȩ",ḟ:"ḟ",ǵ:"ǵ",ḡ:"ḡ",ğ:"ğ",ǧ:"ǧ",ĝ:"ĝ",ġ:"ġ",ģ:"ģ",ḧ:"ḧ",ȟ:"ȟ",ĥ:"ĥ",ḣ:"ḣ",ḩ:"ḩ",í:"í",ì:"ì",ï:"ï",ḯ:"ḯ",ĩ:"ĩ",ī:"ī",ĭ:"ĭ",ǐ:"ǐ",î:"î",ǰ:"ǰ",ĵ:"ĵ",ḱ:"ḱ",ǩ:"ǩ",ķ:"ķ",ĺ:"ĺ",ľ:"ľ",ļ:"ļ",ḿ:"ḿ",ṁ:"ṁ",ń:"ń",ǹ:"ǹ",ñ:"ñ",ň:"ň",ṅ:"ṅ",ņ:"ņ",ó:"ó",ò:"ò",ö:"ö",ȫ:"ȫ",õ:"õ",ṍ:"ṍ",ṏ:"ṏ",ȭ:"ȭ",ō:"ō",ṓ:"ṓ",ṑ:"ṑ",ŏ:"ŏ",ǒ:"ǒ",ô:"ô",ố:"ố",ồ:"ồ",ỗ:"ỗ",ȯ:"ȯ",ȱ:"ȱ",ő:"ő",ṕ:"ṕ",ṗ:"ṗ",ŕ:"ŕ",ř:"ř",ṙ:"ṙ",ŗ:"ŗ",ś:"ś",ṥ:"ṥ",š:"š",ṧ:"ṧ",ŝ:"ŝ",ṡ:"ṡ",ş:"ş",ẗ:"ẗ",ť:"ť",ṫ:"ṫ",ţ:"ţ",ú:"ú",ù:"ù",ü:"ü",ǘ:"ǘ",ǜ:"ǜ",ǖ:"ǖ",ǚ:"ǚ",ũ:"ũ",ṹ:"ṹ",ū:"ū",ṻ:"ṻ",ŭ:"ŭ",ǔ:"ǔ",û:"û",ů:"ů",ű:"ű",ṽ:"ṽ",ẃ:"ẃ",ẁ:"ẁ",ẅ:"ẅ",ŵ:"ŵ",ẇ:"ẇ",ẘ:"ẘ",ẍ:"ẍ",ẋ:"ẋ",ý:"ý",ỳ:"ỳ",ÿ:"ÿ",ỹ:"ỹ",ȳ:"ȳ",ŷ:"ŷ",ẏ:"ẏ",ẙ:"ẙ",ź:"ź",ž:"ž",ẑ:"ẑ",ż:"ż",Á:"Á",À:"À",Ä:"Ä",Ǟ:"Ǟ",Ã:"Ã",Ā:"Ā",Ă:"Ă",Ắ:"Ắ",Ằ:"Ằ",Ẵ:"Ẵ",Ǎ:"Ǎ",Â:"Â",Ấ:"Ấ",Ầ:"Ầ",Ẫ:"Ẫ",Ȧ:"Ȧ",Ǡ:"Ǡ",Å:"Å",Ǻ:"Ǻ",Ḃ:"Ḃ",Ć:"Ć",Ḉ:"Ḉ",Č:"Č",Ĉ:"Ĉ",Ċ:"Ċ",Ç:"Ç",Ď:"Ď",Ḋ:"Ḋ",Ḑ:"Ḑ",É:"É",È:"È",Ë:"Ë",Ẽ:"Ẽ",Ē:"Ē",Ḗ:"Ḗ",Ḕ:"Ḕ",Ĕ:"Ĕ",Ḝ:"Ḝ",Ě:"Ě",Ê:"Ê",Ế:"Ế",Ề:"Ề",Ễ:"Ễ",Ė:"Ė",Ȩ:"Ȩ",Ḟ:"Ḟ",Ǵ:"Ǵ",Ḡ:"Ḡ",Ğ:"Ğ",Ǧ:"Ǧ",Ĝ:"Ĝ",Ġ:"Ġ",Ģ:"Ģ",Ḧ:"Ḧ",Ȟ:"Ȟ",Ĥ:"Ĥ",Ḣ:"Ḣ",Ḩ:"Ḩ",Í:"Í",Ì:"Ì",Ï:"Ï",Ḯ:"Ḯ",Ĩ:"Ĩ",Ī:"Ī",Ĭ:"Ĭ",Ǐ:"Ǐ",Î:"Î",İ:"İ",Ĵ:"Ĵ",Ḱ:"Ḱ",Ǩ:"Ǩ",Ķ:"Ķ",Ĺ:"Ĺ",Ľ:"Ľ",Ļ:"Ļ",Ḿ:"Ḿ",Ṁ:"Ṁ",Ń:"Ń",Ǹ:"Ǹ",Ñ:"Ñ",Ň:"Ň",Ṅ:"Ṅ",Ņ:"Ņ",Ó:"Ó",Ò:"Ò",Ö:"Ö",Ȫ:"Ȫ",Õ:"Õ",Ṍ:"Ṍ",Ṏ:"Ṏ",Ȭ:"Ȭ",Ō:"Ō",Ṓ:"Ṓ",Ṑ:"Ṑ",Ŏ:"Ŏ",Ǒ:"Ǒ",Ô:"Ô",Ố:"Ố",Ồ:"Ồ",Ỗ:"Ỗ",Ȯ:"Ȯ",Ȱ:"Ȱ",Ő:"Ő",Ṕ:"Ṕ",Ṗ:"Ṗ",Ŕ:"Ŕ",Ř:"Ř",Ṙ:"Ṙ",Ŗ:"Ŗ",Ś:"Ś",Ṥ:"Ṥ",Š:"Š",Ṧ:"Ṧ",Ŝ:"Ŝ",Ṡ:"Ṡ",Ş:"Ş",Ť:"Ť",Ṫ:"Ṫ",Ţ:"Ţ",Ú:"Ú",Ù:"Ù",Ü:"Ü",Ǘ:"Ǘ",Ǜ:"Ǜ",Ǖ:"Ǖ",Ǚ:"Ǚ",Ũ:"Ũ",Ṹ:"Ṹ",Ū:"Ū",Ṻ:"Ṻ",Ŭ:"Ŭ",Ǔ:"Ǔ",Û:"Û",Ů:"Ů",Ű:"Ű",Ṽ:"Ṽ",Ẃ:"Ẃ",Ẁ:"Ẁ",Ẅ:"Ẅ",Ŵ:"Ŵ",Ẇ:"Ẇ",Ẍ:"Ẍ",Ẋ:"Ẋ",Ý:"Ý",Ỳ:"Ỳ",Ÿ:"Ÿ",Ỹ:"Ỹ",Ȳ:"Ȳ",Ŷ:"Ŷ",Ẏ:"Ẏ",Ź:"Ź",Ž:"Ž",Ẑ:"Ẑ",Ż:"Ż",ά:"ά",ὰ:"ὰ",ᾱ:"ᾱ",ᾰ:"ᾰ",έ:"έ",ὲ:"ὲ",ή:"ή",ὴ:"ὴ",ί:"ί",ὶ:"ὶ",ϊ:"ϊ",ΐ:"ΐ",ῒ:"ῒ",ῑ:"ῑ",ῐ:"ῐ",ό:"ό",ὸ:"ὸ",ύ:"ύ",ὺ:"ὺ",ϋ:"ϋ",ΰ:"ΰ",ῢ:"ῢ",ῡ:"ῡ",ῠ:"ῠ",ώ:"ώ",ὼ:"ὼ",Ύ:"Ύ",Ὺ:"Ὺ",Ϋ:"Ϋ",Ῡ:"Ῡ",Ῠ:"Ῠ",Ώ:"Ώ",Ὼ:"Ὼ"};class za{constructor(e,t){this.mode=void 0,this.gullet=void 0,this.settings=void 0,this.leftrightDepth=void 0,this.nextToken=void 0,this.mode="math",this.gullet=new Fc(e,t,this.mode),this.settings=t,this.leftrightDepth=0,this.nextToken=null}expect(e,t){if(t===void 0&&(t=!0),this.fetch().text!==e)throw new _("Expected '"+e+"', got '"+this.fetch().text+"'",this.fetch());t&&this.consume()}consume(){this.nextToken=null}fetch(){return this.nextToken==null&&(this.nextToken=this.gullet.expandNextToken()),this.nextToken}switchMode(e){this.mode=e,this.gullet.switchMode(e)}parse(){this.settings.globalGroup||this.gullet.beginGroup(),this.settings.colorIsTextColor&&this.gullet.macros.set("\\color","\\textcolor");try{var e=this.parseExpression(!1);return this.expect("EOF"),this.settings.globalGroup||this.gullet.endGroup(),e}finally{this.gullet.endGroups()}}subparse(e){var t=this.nextToken;this.consume(),this.gullet.pushToken(new Te("}")),this.gullet.pushTokens(e);var r=this.parseExpression(!1);return this.expect("}"),this.nextToken=t,r}parseExpression(e,t){for(var r=[];;){this.mode==="math"&&this.consumeSpaces();var n=this.fetch();if(za.endOfExpression.has(n.text)||t&&n.text===t||e&&st[n.text]&&st[n.text].infix)break;var s=this.parseAtom(t);if(s){if(s.type==="internal")continue}else break;r.push(s)}return this.mode==="text"&&this.formLigatures(r),this.handleInfixNodes(r)}handleInfixNodes(e){for(var t=-1,r,n=0;n<e.length;n++){var s=e[n];if(s.type==="infix"){if(t!==-1)throw new _("only one infix operator per group",s.token);t=n,r=s.replaceWith}}if(t!==-1&&r){var o,h,c=e.slice(0,t),m=e.slice(t+1);c.length===1&&c[0].type==="ordgroup"?o=c[0]:o={type:"ordgroup",mode:this.mode,body:c},m.length===1&&m[0].type==="ordgroup"?h=m[0]:h={type:"ordgroup",mode:this.mode,body:m};var p;return r==="\\\\abovefrac"?p=this.callFunction(r,[o,e[t],h],[]):p=this.callFunction(r,[o,h],[]),[p]}else return e}handleSupSubscript(e){var t=this.fetch(),r=t.text;this.consume(),this.consumeSpaces();var n;do{var s;n=this.parseGroup(e)}while(((s=n)==null?void 0:s.type)==="internal");if(!n)throw new _("Expected group after '"+r+"'",t);return n}formatUnsupportedCmd(e){for(var t=[],r=0;r<e.length;r++)t.push({type:"textord",mode:"text",text:e[r]});var n={type:"text",mode:this.mode,body:t},s={type:"color",mode:this.mode,color:this.settings.errorColor,body:[n]};return s}parseAtom(e){var t=this.parseGroup("atom",e);if((t==null?void 0:t.type)==="internal"||this.mode==="text")return t;for(var r,n;;){this.consumeSpaces();var s=this.fetch();if(s.text==="\\limits"||s.text==="\\nolimits"){if(t&&t.type==="op")t.limits=s.text==="\\limits",t.alwaysHandleSupSub=!0;else if(t&&t.type==="operatorname")t.alwaysHandleSupSub&&(t.limits=s.text==="\\limits");else throw new _("Limit controls must follow a math operator",s);this.consume()}else if(s.text==="^"){if(r)throw new _("Double superscript",s);r=this.handleSupSubscript("superscript")}else if(s.text==="_"){if(n)throw new _("Double subscript",s);n=this.handleSupSubscript("subscript")}else if(s.text==="'"){if(r)throw new _("Double superscript",s);var o={type:"textord",mode:this.mode,text:"\\prime"},h=[o];for(this.consume();this.fetch().text==="'";)h.push(o),this.consume();this.fetch().text==="^"&&h.push(this.handleSupSubscript("superscript")),r={type:"ordgroup",mode:this.mode,body:h}}else if(la[s.text]){var c=es.test(s.text),m=[];for(m.push(new Te(la[s.text])),this.consume();;){var p=this.fetch().text;if(!la[p]||es.test(p)!==c)break;m.unshift(new Te(la[p])),this.consume()}var f=this.subparse(m);c?n={type:"ordgroup",mode:"math",body:f}:r={type:"ordgroup",mode:"math",body:f}}else break}return r&&n?{type:"supsub",mode:this.mode,base:t,sup:r,sub:n}:r?{type:"supsub",mode:this.mode,base:t,sup:r}:n?{type:"supsub",mode:this.mode,base:t,sub:n}:t}parseFunction(e,t){var r=this.fetch(),n=r.text,s=st[n];if(!s)return null;if(this.consume(),t&&t!=="atom"&&!s.allowedInArgument)throw new _("Got function '"+n+"' with no arguments"+(t?" as "+t:""),r);if(this.mode==="text"&&!s.allowedInText)throw new _("Can't use function '"+n+"' in text mode",r);if(this.mode==="math"&&s.allowedInMath===!1)throw new _("Can't use function '"+n+"' in math mode",r);var o=this.parseArguments(n,s),h=o.args,c=o.optArgs;return this.callFunction(n,h,c,r,e)}callFunction(e,t,r,n,s){var o={funcName:e,parser:this,token:n,breakOnTokenText:s},h=st[e];if(h&&h.handler)return h.handler(o,t,r);throw new _("No function handler for "+e)}parseArguments(e,t){var r,n=(r=t.numOptionalArgs)!=null?r:0,s=t.numArgs+n;if(s===0)return{args:[],optArgs:[]};for(var o=[],h=[],c=0;c<s;c++){var m,p=(m=t.argTypes)==null?void 0:m[c],f=c<n;("primitive"in t&&t.primitive&&p==null||t.type==="sqrt"&&c===1&&h[0]==null)&&(p="primitive");var x=this.parseGroupOfType("argument to '"+e+"'",p,f);if(f)h.push(x);else if(x!=null)o.push(x);else throw new _("Null argument, please report this as a bug")}return{args:o,optArgs:h}}parseGroupOfType(e,t,r){switch(t){case"color":return this.parseColorGroup(r);case"size":return this.parseSizeGroup(r);case"url":return this.parseUrlGroup(r);case"math":case"text":return this.parseArgumentGroup(r,t);case"hbox":{var n=this.parseArgumentGroup(r,"text");return n!=null?{type:"styling",mode:n.mode,body:[n],style:"text",resetFont:!0}:null}case"raw":{var s=this.parseStringGroup(r);return s!=null?{type:"raw",mode:"text",string:s.text}:null}case"primitive":{if(r)throw new _("A primitive argument cannot be optional");var o=this.parseGroup(e);if(o==null)throw new _("Expected group as "+e,this.fetch());return o}case"original":case void 0:return this.parseArgumentGroup(r);default:throw new _("Unknown group type as "+e,this.fetch())}}consumeSpaces(){for(;this.fetch().text===" ";)this.consume()}parseStringGroup(e){var t=this.gullet.scanArgument(e);if(t==null)return null;for(var r="",n;(n=this.fetch()).text!=="EOF";)r+=n.text,this.consume();return this.consume(),t.text=r,t}parseRegexGroup(e,t){for(var r=this.fetch(),n=r,s="",o;(o=this.fetch()).text!=="EOF"&&e.test(s+o.text);)n=o,s+=n.text,this.consume();if(s==="")throw new _("Invalid "+t+": '"+r.text+"'",r);return r.range(n,s)}parseColorGroup(e){var t=this.parseStringGroup(e);if(t==null)return null;var r=/^(#[a-f0-9]{3,4}|#[a-f0-9]{6}|#[a-f0-9]{8}|[a-f0-9]{6}|[a-z]+)$/i.exec(t.text);if(!r)throw new _("Invalid color: '"+t.text+"'",t);var n=r[0];return/^[0-9a-f]{6}$/i.test(n)&&(n="#"+n),{type:"color-token",mode:this.mode,color:n}}parseSizeGroup(e){var t,r=!1;if(this.gullet.consumeSpaces(),!e&&this.gullet.future().text!=="{"?t=this.parseRegexGroup(/^[-+]? *(?:$|\d+|\d+\.\d*|\.\d*) *[a-z]{0,2} *$/,"size"):t=this.parseStringGroup(e),!t)return null;!e&&t.text.length===0&&(t.text="0pt",r=!0);var n=/([-+]?) *(\d+(?:\.\d*)?|\.\d+) *([a-z]{2})/.exec(t.text);if(!n)throw new _("Invalid size: '"+t.text+"'",t);var s={number:+(n[1]+n[2]),unit:n[3]};if(!ks(s))throw new _("Invalid unit: '"+s.unit+"'",t);return{type:"size",mode:this.mode,value:s,isBlank:r}}parseUrlGroup(e){this.gullet.lexer.setCatcode("%",13),this.gullet.lexer.setCatcode("~",12);var t=this.parseStringGroup(e);if(this.gullet.lexer.setCatcode("%",14),this.gullet.lexer.setCatcode("~",13),t==null)return null;var r=t.text.replace(/\\([#$%&~_^{}])/g,"$1");return{type:"url",mode:this.mode,url:r}}parseArgumentGroup(e,t){var r=this.gullet.scanArgument(e);if(r==null)return null;var n=this.mode;t&&this.switchMode(t),this.gullet.beginGroup();var s=this.parseExpression(!1,"EOF");this.expect("EOF"),this.gullet.endGroup();var o={type:"ordgroup",mode:this.mode,loc:r.loc,body:s};return t&&this.switchMode(n),o}parseGroup(e,t){var r=this.fetch(),n=r.text,s;if(n==="{"||n==="\\begingroup"){this.consume();var o=n==="{"?"}":"\\endgroup";this.gullet.beginGroup();var h=this.parseExpression(!1,o),c=this.fetch();this.expect(o),this.gullet.endGroup(),s={type:"ordgroup",mode:this.mode,loc:ke.range(r,c),body:h,semisimple:n==="\\begingroup"||void 0}}else if(s=this.parseFunction(t,e)||this.parseSymbol(),s==null&&n[0]==="\\"&&!Object.prototype.hasOwnProperty.call(ci,n)){if(this.settings.throwOnError)throw new _("Undefined control sequence: "+n,r);s=this.formatUnsupportedCmd(n),this.consume()}return s}formLigatures(e){for(var t=e.length-1,r=0;r<t;++r){var n=e[r];if(n.type==="textord"){var s=n.text,o=e[r+1];if(!(!o||o.type!=="textord")){if(s==="-"&&o.text==="-"){var h=e[r+2];r+1<t&&h&&h.type==="textord"&&h.text==="-"?(e.splice(r,3,{type:"textord",mode:"text",loc:ke.range(n,h),text:"---"}),t-=2):(e.splice(r,2,{type:"textord",mode:"text",loc:ke.range(n,o),text:"--"}),t-=1)}(s==="'"||s==="`")&&o.text===s&&(e.splice(r,2,{type:"textord",mode:"text",loc:ke.range(n,o),text:s+s}),t-=1)}}}}parseSymbol(){var e=this.fetch(),t=e.text;if(/^\\verb[^a-zA-Z]/.test(t)){this.consume();var r=t.slice(5),n=r.charAt(0)==="*";if(n&&(r=r.slice(1)),r.length<2||r.charAt(0)!==r.slice(-1))throw new _(`\\verb assertion failed --
                    please report what input caused this bug`);return r=r.slice(1,-1),{type:"verb",mode:"text",body:r,star:n}}Object.prototype.hasOwnProperty.call(ts,t[0])&&!ee[this.mode][t[0]]&&(this.settings.strict&&this.mode==="math"&&this.settings.reportNonstrict("unicodeTextInMathMode",'Accented Unicode text character "'+t[0]+'" used in math mode',e),t=ts[t[0]]+t.slice(1));var s=Pc.exec(t);s&&(t=t.substring(0,s.index),t==="i"?t="ı":t==="j"&&(t="ȷ"));var o;if(ee[this.mode][t]){this.settings.strict&&this.mode==="math"&&rr.includes(t)&&this.settings.reportNonstrict("unicodeTextInMathMode",'Latin-1/Unicode text character "'+t[0]+'" used in math mode',e);var h=ee[this.mode][t].group,c=ke.range(e),m;Vh(h)?m={type:"atom",mode:this.mode,family:h,loc:c,text:t}:m={type:h,mode:this.mode,loc:c,text:t},o=m}else if(t.charCodeAt(0)>=128)this.settings.strict&&(xs(t.charCodeAt(0))?this.mode==="math"&&this.settings.reportNonstrict("unicodeTextInMathMode",'Unicode text character "'+t[0]+'" used in math mode',e):this.settings.reportNonstrict("unknownSymbol",'Unrecognized Unicode character "'+t[0]+'"'+(" ("+t.charCodeAt(0)+")"),e)),o={type:"textord",mode:"text",loc:ke.range(e),text:t};else return null;if(this.consume(),s)for(var p=0;p<s[0].length;p++){var f=s[0][p];if(!Va[f])throw new _("Unknown accent ' "+f+"'",e);var x=Va[f][this.mode]||Va[f].text;if(!x)throw new _("Accent "+f+" unsupported in "+this.mode+" mode",e);o={type:"accent",mode:this.mode,loc:ke.range(e),label:x,isStretchy:!1,isShifty:!0,base:o}}return o}}za.endOfExpression=new Set(["}","\\endgroup","\\end","\\right","&"]);var Hr=function(e,t){if(!(typeof e=="string"||e instanceof String))throw new TypeError("KaTeX can only parse string typed expression");var r=new za(e,t);delete r.gullet.macros.current["\\df@tag"];var n=r.parse();if(delete r.gullet.macros.current["\\current@color"],delete r.gullet.macros.current["\\color"],r.gullet.macros.get("\\df@tag")){if(!t.displayMode)throw new _("\\tag works only in display equations");n=[{type:"tag",mode:"text",body:n,tag:r.subparse([new Te("\\df@tag")])}]}return n},di=function(e,t,r){t.textContent="";var n=Wr(e,r).toNode();t.appendChild(n)};typeof document<"u"&&document.compatMode!=="CSS1Compat"&&(typeof console<"u"&&console.warn("Warning: KaTeX doesn't work in quirks mode. Make sure your website has a suitable doctype."),di=function(){throw new _("KaTeX doesn't work in quirks mode.")});var jc=function(e,t){var r=Wr(e,t).toMarkup();return r},Nc=function(e,t){var r=new Dr(t);return Hr(e,r)},ui=function(e,t,r){if(r.throwOnError||!(e instanceof _))throw e;var n=T(["katex-error"],[new Me(t)]);return n.setAttribute("title",e.toString()),n.setAttribute("style","color:"+r.errorColor),n},Wr=function(e,t){var r=new Dr(t);try{var n=Hr(e,r);return Bh(n,e,r)}catch(s){return ui(s,e,r)}},Gc=function(e,t){var r=new Dr(t);try{var n=Hr(e,r);return qh(n,e,r)}catch(s){return ui(s,e,r)}},Hc="0.18.10",Wc={Span:It,Anchor:ba,SymbolNode:Me,SvgNode:Qe,PathNode:ot,LineNode:ar},Vc={version:Hc,render:di,renderToString:jc,ParseError:_,SETTINGS_SCHEMA:Ja,__parse:Nc,__renderToDomTree:Wr,__renderToHTMLTree:Gc,__setFontMetrics:vh,__defineSymbol:i,__defineFunction:R,__defineMacro:u,__domTree:Wc};const Uc=/^(\${1,2})(?!\$)((?:\\.|[^\\\n])*?(?:\\.|[^\\\n\$]))\1(?=[\s?!\.,:？！。，：]|$)/,Xc=/^(\${1,2})(?!\$)((?:\\.|[^\\\n])*?(?:\\.|[^\\\n\$]))\1/,Zc=/^(\${1,2})\n((?:\\[^]|[^\\])+?)\n\1(?:\n|$)/;function Kc(a={}){return{extensions:[Yc(a,as(a,!1)),Qc(a,as(a,!0))]}}function as(a,e){return t=>Vc.renderToString(t.text,{...a,displayMode:t.displayMode})+(e?`
`:"")}function Yc(a,e){const t=a&&a.nonStandard,r=t?Xc:Uc;return{name:"inlineKatex",level:"inline",start(n){let s,o=n;for(;o;){if(s=o.indexOf("$"),s===-1)return;if((t?s>-1:s===0||o.charAt(s-1)===" ")&&o.substring(s).match(r))return s;o=o.substring(s+1).replace(/^\$+/,"")}},tokenizer(n,s){const o=n.match(r);if(o)return{type:"inlineKatex",raw:o[0],text:o[2].trim(),displayMode:o[1].length===2}},renderer:e}}function Qc(a,e){return{name:"blockKatex",level:"block",tokenizer(t,r){const n=t.match(Zc);if(n)return{type:"blockKatex",raw:n[0],text:n[2].trim(),displayMode:n[1].length===2}},renderer:e}}const mi=new ys({renderer:{link({href:a,tokens:e}){const t=this.parser.parseInline(e);return a&&a.startsWith("help:")?`<a href="#" class="glossary-link" data-help-id="${Ce(a.slice(5))}">${t}</a>`:a&&a.startsWith("guide:")?`<a href="#" class="guide-link" data-guide-id="${Ce(a.slice(6))}">${t}</a>`:/^(https?:|mailto:)/i.test(a??"")?`<a href="${Ce(a)}" target="_blank" rel="noopener noreferrer">${t}</a>`:t},image({href:a,title:e,text:t}){const r=ad(a,t,e);if(r)return r;const n=Jc(a)||a,s=e?` title="${Ce(e)}"`:"";return`<img class="glossary-img" src="${Ce(n)}" alt=""${Ce(t||"")}"${s}>`}}});mi.use(Kc({throwOnError:!1,nonStandard:!0}));let Ua=null;function Jc(a){if(!a||/^(https?:)?\/\//.test(a)||a.startsWith("data:"))return null;if(!Ua){const e=Object.assign({});Ua=new Map(Object.entries(e).map(([t,r])=>[t.split("/").pop(),r]))}return Ua.get(a.replace(/^\.?\/?assets\//,""))||null}const ed={"#1b1f27":"bg","#2a303b":"raised","#6b7280":"line","#9ca3af":"label","#c9d1d9":"ink","#5aa9e6":"blue","#e6b84f":"yellow","#ef6f6c":"red","#7ee787":"green"},Ce=a=>String(a).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;"),br=Object.fromEntries(Object.entries(Object.assign({"/src/glossary/assets/3d-tiles.svg":()=>I(()=>import("./3d-tiles-BU_X2Ko1.js"),[]).then(a=>a.default),"/src/glossary/assets/baseline-parallax.svg":()=>I(()=>import("./baseline-parallax-CaYQOr5h.js"),[]).then(a=>a.default),"/src/glossary/assets/bundle-adjustment.svg":()=>I(()=>import("./bundle-adjustment-CzusDzWE.js"),[]).then(a=>a.default),"/src/glossary/assets/camera-pose.svg":()=>I(()=>import("./camera-pose-Dbblci1T.js"),[]).then(a=>a.default),"/src/glossary/assets/cheirality.svg":()=>I(()=>import("./cheirality-BYTpg0WL.js"),[]).then(a=>a.default),"/src/glossary/assets/cloud-distance.svg":()=>I(()=>import("./cloud-distance-CJ7_ieAE.js"),[]).then(a=>a.default),"/src/glossary/assets/cog-pyramid.svg":()=>I(()=>import("./cog-pyramid-C2Ug7ili.js"),[]).then(a=>a.default),"/src/glossary/assets/contour-lines.svg":()=>I(()=>import("./contour-lines-D2J0X8Bl.js"),[]).then(a=>a.default),"/src/glossary/assets/crs-polar.svg":()=>I(()=>import("./crs-polar-nVrBadjY.js"),[]).then(a=>a.default),"/src/glossary/assets/cycle-consistency.svg":()=>I(()=>import("./cycle-consistency-i1_Wbx0D.js"),[]).then(a=>a.default),"/src/glossary/assets/dem-binning.svg":()=>I(()=>import("./dem-binning-BHRHvz8Z.js"),[]).then(a=>a.default),"/src/glossary/assets/dem-coregistration.svg":()=>I(()=>import("./dem-coregistration-DJGOVUq4.js"),[]).then(a=>a.default),"/src/glossary/assets/dem-of-difference.svg":()=>I(()=>import("./dem-of-difference-BgwT2akF.js"),[]).then(a=>a.default),"/src/glossary/assets/depth-map.svg":()=>I(()=>import("./depth-map-DgzVoViY.js"),[]).then(a=>a.default),"/src/glossary/assets/elevation-profile.svg":()=>I(()=>import("./elevation-profile-D6tfsroi.js"),[]).then(a=>a.default),"/src/glossary/assets/epipolar-geometry.svg":()=>I(()=>import("./epipolar-geometry-BynWckPU.js"),[]).then(a=>a.default),"/src/glossary/assets/fiducial-marks.svg":()=>I(()=>import("./fiducial-marks-Bl536QIZ.js"),[]).then(a=>a.default),"/src/glossary/assets/focal-length-fov.svg":()=>I(()=>import("./focal-length-fov-viJtD9DZ.js"),[]).then(a=>a.default),"/src/glossary/assets/fundamental-matrix.svg":()=>I(()=>import("./fundamental-matrix-BqXHxJY2.js"),[]).then(a=>a.default),"/src/glossary/assets/gap-interpolation.svg":()=>I(()=>import("./gap-interpolation-DPdyXp-M.js"),[]).then(a=>a.default),"/src/glossary/assets/gauge-freedom.svg":()=>I(()=>import("./gauge-freedom-CGlTczpi.js"),[]).then(a=>a.default),"/src/glossary/assets/gcp-marking.svg":()=>I(()=>import("./gcp-marking-Bm2UNabj.js"),[]).then(a=>a.default),"/src/glossary/assets/geometric-consistency.svg":()=>I(()=>import("./geometric-consistency-DOyiLzNE.js"),[]).then(a=>a.default),"/src/glossary/assets/georeferencing.svg":()=>I(()=>import("./georeferencing-Cf0d-HLA.js"),[]).then(a=>a.default),"/src/glossary/assets/graph-cut.svg":()=>I(()=>import("./graph-cut-CBibSMlh.js"),[]).then(a=>a.default),"/src/glossary/assets/ground-classification.svg":()=>I(()=>import("./ground-classification-HvZ-qtGl.js"),[]).then(a=>a.default),"/src/glossary/assets/gsd.svg":()=>I(()=>import("./gsd-r2TH84B6.js"),[]).then(a=>a.default),"/src/glossary/assets/homography-vs-fundamental.svg":()=>I(()=>import("./homography-vs-fundamental-BCbEIubO.js"),[]).then(a=>a.default),"/src/glossary/assets/icp-point-to-plane.svg":()=>I(()=>import("./icp-point-to-plane-Ecxb3CGC.js"),[]).then(a=>a.default),"/src/glossary/assets/image-mask.svg":()=>I(()=>import("./image-mask-DfRaYdUo.js"),[]).then(a=>a.default),"/src/glossary/assets/image-sharpness.svg":()=>I(()=>import("./image-sharpness-JGPIjyR7.js"),[]).then(a=>a.default),"/src/glossary/assets/incremental-sfm.svg":()=>I(()=>import("./incremental-sfm-D92RaYNM.js"),[]).then(a=>a.default),"/src/glossary/assets/keypoint-matches.svg":()=>I(()=>import("./keypoint-matches-FxU0QmL4.js"),[]).then(a=>a.default),"/src/glossary/assets/lens-distortion.svg":()=>I(()=>import("./lens-distortion-Cbc8n7Dv.js"),[]).then(a=>a.default),"/src/glossary/assets/level-of-detail.svg":()=>I(()=>import("./level-of-detail-Dwydb-_a.js"),[]).then(a=>a.default),"/src/glossary/assets/lowe-ratio.svg":()=>I(()=>import("./lowe-ratio-Ccb1OfBd.js"),[]).then(a=>a.default),"/src/glossary/assets/match-graph.svg":()=>I(()=>import("./match-graph-Ca3mAra5.js"),[]).then(a=>a.default),"/src/glossary/assets/matching-density.svg":()=>I(()=>import("./matching-density-Bknb2GQh.js"),[]).then(a=>a.default),"/src/glossary/assets/mesh-decimation.svg":()=>I(()=>import("./mesh-decimation-CzBNTOHf.js"),[]).then(a=>a.default),"/src/glossary/assets/mesh-smoothing.svg":()=>I(()=>import("./mesh-smoothing-BjgL3ySK.js"),[]).then(a=>a.default),"/src/glossary/assets/multiband-blending.svg":()=>I(()=>import("./multiband-blending-AwkeAETy.js"),[]).then(a=>a.default),"/src/glossary/assets/mvs-pipeline.svg":()=>I(()=>import("./mvs-pipeline-BWhFm8zi.js"),[]).then(a=>a.default),"/src/glossary/assets/ortho-seamlines.svg":()=>I(()=>import("./ortho-seamlines-Cmnsrm13.js"),[]).then(a=>a.default),"/src/glossary/assets/orthophoto-vs-perspective.svg":()=>I(()=>import("./orthophoto-vs-perspective-BdulHUOE.js"),[]).then(a=>a.default),"/src/glossary/assets/patchmatch.svg":()=>I(()=>import("./patchmatch-B-hA5MJo.js"),[]).then(a=>a.default),"/src/glossary/assets/photometric-cost.svg":()=>I(()=>import("./photometric-cost-BP675HNs.js"),[]).then(a=>a.default),"/src/glossary/assets/pinhole-projection.svg":()=>I(()=>import("./pinhole-projection-BNuBd3AE.js"),[]).then(a=>a.default),"/src/glossary/assets/pnp-resection.svg":()=>I(()=>import("./pnp-resection-D9pJINf9.js"),[]).then(a=>a.default),"/src/glossary/assets/poisson-mesh.svg":()=>I(()=>import("./poisson-mesh-sKwWIpar.js"),[]).then(a=>a.default),"/src/glossary/assets/preselection.svg":()=>I(()=>import("./preselection-IxQx_INu.js"),[]).then(a=>a.default),"/src/glossary/assets/principal-point.svg":()=>I(()=>import("./principal-point-BKfvw5vF.js"),[]).then(a=>a.default),"/src/glossary/assets/ransac.svg":()=>I(()=>import("./ransac-DkFo6pYv.js"),[]).then(a=>a.default),"/src/glossary/assets/scale-bar.svg":()=>I(()=>import("./scale-bar-BfLbQ0cZ.js"),[]).then(a=>a.default),"/src/glossary/assets/seam-levelling.svg":()=>I(()=>import("./seam-levelling-VtEoMiY7.js"),[]).then(a=>a.default),"/src/glossary/assets/seamlines.svg":()=>I(()=>import("./seamlines-Q2Vae5Tt.js"),[]).then(a=>a.default),"/src/glossary/assets/self-calibration.svg":()=>I(()=>import("./self-calibration-BuVmvb5O.js"),[]).then(a=>a.default),"/src/glossary/assets/sensor-grouping.svg":()=>I(()=>import("./sensor-grouping-ewEbXDEW.js"),[]).then(a=>a.default),"/src/glossary/assets/sift-descriptor.svg":()=>I(()=>import("./sift-descriptor-D-rprGdc.js"),[]).then(a=>a.default),"/src/glossary/assets/sift-scale-space.svg":()=>I(()=>import("./sift-scale-space-CNHm0biS.js"),[]).then(a=>a.default),"/src/glossary/assets/sparse-vs-dense.svg":()=>I(()=>import("./sparse-vs-dense-CjqSGm9N.js"),[]).then(a=>a.default),"/src/glossary/assets/statistical-outlier-removal.svg":()=>I(()=>import("./statistical-outlier-removal-CEx5adoo.js"),[]).then(a=>a.default),"/src/glossary/assets/surface-normal.svg":()=>I(()=>import("./surface-normal-lUW-VBOA.js"),[]).then(a=>a.default),"/src/glossary/assets/terrain-derivatives.svg":()=>I(()=>import("./terrain-derivatives-CLvtBqlh.js"),[]).then(a=>a.default),"/src/glossary/assets/texture-atlas.svg":()=>I(()=>import("./texture-atlas-BqRuk1wz.js"),[]).then(a=>a.default),"/src/glossary/assets/track.svg":()=>I(()=>import("./track-BwBnqzD_.js"),[]).then(a=>a.default),"/src/glossary/assets/triangulation.svg":()=>I(()=>import("./triangulation-BshmIBur.js"),[]).then(a=>a.default),"/src/glossary/assets/view-selection.svg":()=>I(()=>import("./view-selection-mRm-Vokm.js"),[]).then(a=>a.default),"/src/glossary/assets/volume-cut-fill.svg":()=>I(()=>import("./volume-cut-fill-Bq6VA_sR.js"),[]).then(a=>a.default)})).map(([a,e])=>[a.split("/").pop(),e])),Ft=new Map,td=a=>a&&/\.svg$/i.test(a)?a.replace(/^\.?\/?assets\//,""):null;async function ld(a,e="",t=null){if(!Ft.has(a)){if(!br[a])throw new Error(`no glossary figure ${a}`);Ft.set(a,await br[a]())}return pi(a,Ft.get(a),e,t)}function ad(a,e,t){const r=td(a);if(!r||!br[r])return null;if(Ft.has(r))return pi(r,Ft.get(r),e,t);const n=t?` data-title="${Ce(t)}"`:"";return`<span class="glossary-img glossary-fig-pending" data-fig="${Ce(r)}" data-alt="${Ce(e||"")}"${n} role="img" aria-label="${Ce(e||"")}"></span>`}function pi(a,e,t,r){const n=`fig-${a.replace(/\.svg$/i,"").replace(/[^\w-]/g,"")}-`;return e.replace(/<!--[\s\S]*?-->/g,"").replace(/\bid="([^"]+)"/g,`id="${n}$1"`).replace(/url\(#([^)]+)\)/g,`url(#${n}$1)`).replace(/href="#([^"]+)"/g,`href="#${n}$1"`).replace(/<[a-zA-Z][^>]*>/g,s=>{if(s.startsWith("<image"))return s;const o=[],h=s.replace(/\s(fill|stroke|stop-color)="(#[0-9a-fA-F]{6})"/g,(c,m,p)=>{const f=ed[p.toLowerCase()];return f?(o.push(`${m}:var(--fig-${f},${p})`),""):c});return o.length?h.replace(/\s*(\/?)>$/,` style="${o.join(";")}"$1>`):h}).replace(/^[\s\S]*?<svg\b([^>]*)>/,(s,o)=>{const h=/viewBox="[\d.\s-]*?\s([\d.]+)\s+([\d.]+)"/.exec(o),c=h&&!/\swidth=/.test(o)?` width="${h[1]}" height="${h[2]}"`:"",m=r?`<title>${Ce(r)}</title>`:"";return`<svg${o}${c} class="glossary-img" role="img" aria-label="${Ce(t||"")}">${m}`})}function rd(a,{selfId:e=null,autoLink:t=!0}={}){const r=mi.parse(a);return t?S0(r,e):r}function hd(a){return rd(a||"",{selfId:null})}export{ld as loadFigure,hd as renderGuide,rd as renderHelpMarkdown};
