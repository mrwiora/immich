# Facial recognition

## Overview

Immich recognizes faces in your photos and videos and groups them together into people. You can then assign names to these people and search for them.

The list of people is shown in the Explore page.

<img src={require('./img/facial-recognition-1.webp').default} title='Facial Recognition 1' />

Upon clicking on a person, a list of assets that contain their face will be shown.

<img src={require('./img/facial-recognition-2.webp').default} title='Facial Recognition 2' />

The asset detail view will also show the faces that are recognized in the asset.

<img src={require('./img/facial-recognition-3.webp').default} title='Facial Recognition 3' />

## Actions

Additional actions you can do include:

- Changing the feature photo of the person
- Hiding the faces of a person from the Explore page and detail view
- Setting a person's date of birth, so that the age of the person can be shown at the time the photo was taken
- Merging two or more detected people into one person
- Favoriting a person to pin them to the top of the list

It can be found from the app bar when you access the detail view of a person.

<img src={require('./img/facial-recognition-4.webp').default} title='Facial Recognition 4' />

## Grouping faces

When several faces belong to the same person, they can be grouped in one step:

- **In a photo or video**, open its detail panel and click _Group faces_ below the people.
- **In a folder**, open it in the folder view and click _Group faces_. The dialog lists every person and every unassigned face found in the files directly in this folder, without its subfolders.

Select the faces that are the same person and click _Group as one person_. To add faces to someone you already have, even just a single face, select that person in the list below the faces too. The people most similar to the first selected face come first.

For everyone you select, _Where they appear_ lists the files they were found in. For videos it shows a timeline with the sampled frames the person was seen in; click a mark to play the video from there. If two of the selected people are visible in the same frame or photo, you are warned, because they can hardly be the same person. Videos that were scanned before this was recorded only show one mark per person until face detection is run again with _Refresh_.

Faces without a person are assigned to the selected person, or to a new person if there is none. If you select different people, they are merged completely, including their faces in other photos and videos. The first selected person with a name is kept. Merging people can't be undone, so you are asked to confirm it first.

## How face detection works

Face detection sends the generated preview image to the machine learning service for processing. The service checks if it has the relevant model downloaded and downloads it if not. The image is decoded, pre-processed and passed to the face detection model (with hardware acceleration if configured). The bounding boxes and scores outputted from this model are used to crop and preprocess the image once again to be passed to a facial recognition model (also accelerated if configured). The embeddings from the recognition model, together with the bounding boxes and scores from the face detection model, are then sent back to the server to be added to the database. The embeddings in particular are indexed so they can be searched quickly during facial recognition clustering.

### Videos

By default, faces in a video are only detected in its preview image, which is the first frame of the video. When _Video frame interval_ is set, the whole video is split into equally sized sections of at most that percentage of its duration, and a frame from the middle of each section is analyzed instead. For example, a value of 10 analyzes 10 frames spread evenly across the video, no matter how long it is.

The same person usually appears in many of these frames, so only one face is kept per person and video: the frames are compared with each other using the _Maximum recognition distance_, and the largest, most confident face of each person is stored together with the positions of all frames the person was seen in. Faces in the same frame are never treated as the same person. This keeps a single video from creating many faces of the same person, which would otherwise satisfy _Minimum recognized faces_ on its own.

## How facial recognition works

The facial recognition algorithm we use is derived from [DBSCAN](https://www.youtube.com/watch?v=RDZUdRSDOok), a popular clustering algorithm. It essentially treats each detected face as a point in a graph and aims to group points that are close to each other.

:::note
An important concept is whether something is a _core point_. A core point has a minimum number of points around it within a certain distance. A non-core point can only be assigned to a cluster if it can reach a core point; a non-core point can't be used to extend a cluster even if it's part of one. In Immich, the _Minimum Recognized Faces_ setting controls the threshold to be considered a core point.
:::

For each face, it looks around it to find other faces within a certain distance. Faces within this distance are considered similar, so it then checks if any of these faces are associated with a person.

If there is an existing person, it assigns the person of the most similar face to the face being processed.

If there is none, then it has to determine something from the DBSCAN algorithm: whether the face is a _core point_. If there are a certain number of similar faces (by default 3, including the face being considered), then this face is a core point. A new person is created for this face and the face is assigned to it. When other faces are processed, if they're similar to this face, they'll see that it has an associated person and can be assigned to that person.

However, if there aren't enough similar faces, no new person will be created. Instead, the face will wait for all the other faces to be processed to see if any matches that previously didn't have an associated person now do. If they do, then the face will be assigned to that person. If not, this face will be considered an outlier, such as a stranger in the background of an image.

The algorithm has some subtle differences compared to DBSCAN:

- DBSCAN doesn't have a concept of incremental clustering: it clusters all points at once. In contrast, facial recognition has to evolve as more assets are added without re-clustering everything each time.
  - The algorithm described above works within a set of queued assets. Once these faces are processed and a new round of faces are detected, the behavior will not be the same as traditional DBSCAN since it preserves the clusters (people) generated from the previous round.
    - Facial recognition tries to wait for face detection and thumbnail generation to complete before starting for this reason: the larger the set of faces in the queue, the better the results will be.
    - Re-running facial recognition on all assets afterwards does behave like DBSCAN, however.
- DBSCAN is designed for range-based searches (i.e. points within a distance), but high-dimensional vector indices are generally optimized for getting the closest K results. The recognition algorithm doesn't try to get _all_ similar faces within a distance for performance reasons. Instead, it searches for a small number of matches for each face. The end result should be very similar if not identical, but with possibly different performance characteristics.
  - Because of this, part of the recognition process is handled during a nightly job to ensure that unassigned faces with potential matches can be recognized.

:::tip
If you didn't import your assets at once or if the server was able to process jobs faster than you could upload them, it's possible that the clustering was suboptimal. If you haven't put effort into the current results, it may be worth re-running facial recognition on all assets for the best starting point. If it's too late for that, you can also manually assign a selection of unassigned faces and queue _Missing_ for Facial Recognition to help it learn and assign more faces automatically.
:::

## Configuration

Navigating to Administration > Settings > Machine Learning Settings > Facial Recognition will show the options available.

:::tip
It's better to only tweak the parameters here than to set them to something very different unless you're ready to test a variety of options. If you do need to set a parameter to a strict setting, relaxing other settings can be a good option to compensate, and vice versa.

You can learn how the tune the result in this [Guide](/guides/better-facial-clusters)
:::

### Facial recognition model

There are a few different models available; the default is typically considered the best. On more constrained systems where the default is too intensive, you can choose a smaller model instead.

### Minimum detection score

This setting affects whether a result from the face detection model is filtered out as a false positive. It may seem tempting to set this low to detect more faces, but it can lead to false positives that are difficult to deal with and can harm facial recognition. It is strongly recommended not to go below 0.5 for this setting. Setting it to a very high number like 0.9 is also not recommended: the default is already biased toward precision, so a threshold that high leads to many undetected faces.

After changing this setting, it will only apply to new face detection jobs. To apply the new setting to all assets, you need to re-run face detection for all assets.

### Tiled face detection

By default, the face detection model looks at the whole preview image once, scaled down to 640 pixels. Faces that are small in the image, such as in group photos or wide shots, can become too small to detect. When this setting is enabled, the model additionally looks at overlapping 640x640 tiles of the preview, so small faces are seen at a higher resolution. The results of all passes are merged.

This finds more small faces, but face detection takes several times longer because the model runs once per tile. The setting is disabled by default.

After changing this setting, it will only apply to new face detection jobs. To apply the new setting to all assets, you need to re-run face detection for all assets.

### Tiled detection scale

The preview image is resized by this factor before it is split into tiles, from 0.25 to 1. The default of 1 uses the full preview resolution and finds the smallest faces. Lower values need fewer tiles and are faster, but find fewer small faces. This setting only has an effect when tiled face detection is enabled.

### Maximum recognition distance

The distance threshold described in How Facial Recognition Works. The default works well for most people, but it may be worth lowering it if the library has twins or otherwise very similar looking people. A threshold that's too low just means needing to merge duplicate people after facial recognition, whereas a threshold too high can produce unsalvageable results. It is strongly recommended not to go below 0.3 or above 0.7.

### Minimum recognized faces

The core point threshold described in How Facial Recognition Works. This setting has a few implications. First, it takes effect immediately in that people with fewer faces than this are hidden from view. Secondly, it makes clustering more robust as it prevents loosely-related faces from being linked to each other by requiring a certain level of density.

Increasing this setting is a good idea if you increase the recognition distance or reduce the minimum detection score. Setting it to 1 effectively disables the concept of core points, but can be an option if you prefer a more hands-on approach.

### Video frame interval

The distance between the frames analyzed in a video, as a percentage of its duration (see [Videos](#videos)). The default of 0 only uses the video preview. Lower values find more faces at the cost of a longer face detection job: each frame is decoded and sent to the machine learning service separately, so a value of 5 means 20 times the work of the preview for every video.

After changing this setting, it will only apply to new face detection jobs. To apply the new setting to all videos, you need to re-run face detection for all assets.
