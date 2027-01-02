# Feature Specification: Scene Views

**Feature Branch**: not created yet

**Created**: 2027-01-02

**Status**: Draft, for a later change

**Input**: User description: "Live edition furnitures moving should stay in today's 3D *mode*, and all the styles you made would be proposed as 3D *scene/views* - we could imagine later to some rendering options for lights etc in that scene mode."

**Builds on**: [3D view](../009-3d-view/spec.md), which has to be delivered first. Its requirements still apply, and so do those of the features it builds on.

**Words used here**: *3D* is the view of spec 009, where the home can be changed. *Scene* is the new view, only for looking at the home. A *style* is the way a scene is drawn: *Pencil*, *Coloured pencil*, *Realistic* or *Photo*. The *viewpoint* is the place from which the home is seen, with its direction.

**Sample pictures**: the owner saw one room in the four styles on 2027-01-02 and approved how they look. The pictures and what was measured are in [trial.md](trial.md).

## Clarifications

### Session 2027-01-02

- Q: Which of the styles tried are wanted? → A: All of them. Each has its own use.
- Q: Are they other looks of the 3D view? → A: No. Furniture is moved and things are changed in the 3D view, which keeps its look. The styles are offered in a scene view of their own.
- Q: Are options such as lights part of this? → A: Not now. They could come later, in the scene view.
- Q: Can a scene be saved as a picture? → A: Yes, as an image file, in any style.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - See my home as an architect's sketch (Priority: P1)

Someone has arranged their living room in 3D. They click Scene and see the room from the same place, drawn in pencil on paper. They turn around it, try it in coloured pencil, go back to 3D and move the sofa.

**Why this priority**: It brings the scene view itself, with the two styles that suit Archi's simple furniture best. A sketch also says that the plan is still an idea, which helps when talking about it with others.

**Independent Test**: In a furnished home, choose a viewpoint in 3D, switch to Scene, look at both pencil styles from outside and from inside a room, try to move a piece, and go back to 3D.

**Acceptance Scenarios**:

1. **Given** a viewpoint in 3D, from outside or inside a room, **When** the user clicks Scene, **Then** the same home is shown from the same viewpoint, in the style used last.
2. **Given** the scene in Pencil, **When** the user turns, moves or zooms, **Then** the drawing follows continuously, and its strokes stay on the walls and furniture without flickering.
3. **Given** the scene in Pencil, **When** the user chooses Coloured pencil, **Then** the same drawing shows with colours, and the viewpoint stays.
4. **Given** a scene, **When** the user clicks a piece or drags from it, **Then** nothing is selected or moved. Dragging only moves the viewpoint.
5. **Given** something was selected in 3D, **When** the user looks at the scene and goes back to 3D, **Then** it is still selected, and the viewpoint is the one they had in the scene.

---

### User Story 2 - Save the scene as a picture (Priority: P2)

The user likes the pencil sketch of their living room and wants to send it to their family. They click Save picture and get an image file that anyone can open.

**Why this priority**: A sketch is made to be shown to others. It needs only one style to be useful, so it can follow the first story directly.

**Independent Test**: Save a picture in each available style, from outside and from inside a room, open the files without Archi, and compare them with the scene.

**Acceptance Scenarios**:

1. **Given** a finished scene in any style, **When** the user clicks Save picture, **Then** they get one image file that shows the same part of the home, from the same viewpoint and in the same style, without anything of Archi's screen.
2. **Given** a scene in Pencil, Coloured pencil or Realistic that isn't finished, **When** the user clicks Save picture, **Then** Archi says that it is being prepared and saves it once it is finished.
3. **Given** a photo that isn't finished, **When** the user clicks Save picture, **Then** it is saved as it is now, and goes on getting clearer on the screen.
4. **Given** a picture was saved, **When** the user goes on, **Then** the project, its undo history and the viewpoint are as before.

---

### User Story 3 - See my home with daylight and materials (Priority: P2)

The user wants to know how the room would feel. They choose Realistic and see wood, fabric and plaster, with the sun coming through the French window. They walk through the home.

**Why this priority**: It gives the best idea of the atmosphere while still moving freely. The scene view is already useful without it.

**Independent Test**: Look at a home with a room with large windows, a room without windows and a basement in Realistic, from outside and from inside, and walk from one room to another.

**Acceptance Scenarios**:

1. **Given** a room with a window on its sunny side, **When** the user looks at it in Realistic, **Then** the sun falls through the window onto the floor, furniture casts shadows, and the parts in shadow are still lit softly.
2. **Given** a room without windows, **When** the user stands in it, **Then** its walls and furniture can be seen clearly.
3. **Given** a large home whose light takes some seconds to work out, **When** the user chooses Realistic, **Then** a simpler picture shows first, they can already turn it, and the finished light replaces it without a jump of the viewpoint.
4. **Given** the scene seen from outside, **When** the user turns around the home and walls are hidden to show the rooms, **Then** the light in the rooms stays the same.

---

### User Story 4 - Make a photo-like picture (Priority: P3)

The user stands in the corner of the living room and chooses Photo. The picture is grainy at first, and gets clearer while they wait. After about a minute it looks like a photograph.

**Why this priority**: It has the finest light, but takes patience and a capable computer. The Realistic style already answers most questions.

**Independent Test**: Choose Photo in a furnished room, watch the picture get clearer until it is finished, turn a little, and wait again. Repeat on a computer that can't do it.

**Acceptance Scenarios**:

1. **Given** a viewpoint, **When** the user chooses Photo, **Then** a picture shows, gets clearer by itself, says how far it is, and says when it is finished.
2. **Given** a picture being made, **When** the user moves the viewpoint, **Then** they see the Realistic style while moving, and a new picture starts when they stop.
3. **Given** a picture being made, **When** the user switches to another style or view, **Then** the work stops at once.
4. **Given** a computer or browser that can't make such pictures, **When** the user opens the styles, **Then** Photo is there but can't be chosen, with the reason in one sentence. The other styles work.

### Edge Cases

- The plan is empty: the scene says that there is nothing to see yet and leads back to the plan, as 3D does.
- The user clicks Scene while drawing, typing or standing inside a room: unfinished work ends as when switching to 3D, and the user stays in the room.
- The user undoes, or an assistant changes the plan, while a scene is shown: the scene shows the home as it now is. A photo starts again.
- An assistant makes many changes in a row: the scene stays usable, and the light is finished after the last one.
- A change marks something on the plan or in 3D, such as a wardrobe in front of a window: the scene doesn't show the mark. It is there when going back.
- The user picks something to draw or place: the plan is shown with that tool, as from 3D.
- The user chooses another floor: the scene shows the same floors as 3D does.
- The current floor is a basement, or a room has no window: it is lit well enough to see everything in it.
- A piece is of the kind "Other": it has a plain material and is drawn in pencil as a box.
- Two pieces or walls have edges at the same place: the pencil draws one line there, not several that flicker.
- The home is seen from very far: the pencil strokes don't become a black patch.
- The browser tab is hidden while a photo is being made: the work waits, and goes on when the tab is seen again.
- The user changes the size of the window or opens the chat: the scene adapts as 3D does. A photo starts again in the new size.
- The browser stops showing 3D during a scene: Archi goes back to the plan, says so in one sentence, and loses nothing.
- The user moves, changes the style or leaves while a picture waits to be saved: it isn't saved, and one sentence says so.
- The picture can't be made or saved, for example because the disk is full: one sentence says so, and the scene stays.
- The plan is empty: Save picture can't be clicked.
- The user saves several pictures in a row: each gets a file of its own, and none replaces another.
- The style used last can't be shown on this computer any more: Pencil is shown, and the reason is at the style's place.

## Requirements *(mandatory)*

### Functional Requirements

**The scene view**

- **FR-001**: Users MUST be able to choose between the plan, 3D and Scene with one click, and MUST always see which one is shown.
- **FR-002**: Scene MUST offer the styles Pencil, Coloured pencil, Realistic and Photo, each with its name and a small sample picture. Users MUST be able to change the style with one click while looking at the scene.
- **FR-003**: The scene MUST show the same home as 3D: the same floors, walls, openings, furniture and heights, at the same places and sizes. A style MAY round edges and draw lines past corners, but MUST NOT move or resize anything.
- **FR-004**: 3D and Scene MUST share one viewpoint, from outside and from inside a room. Everything that moves the viewpoint in 3D, including Fit, zoom, going inside, walking and the direction setting, MUST work in Scene in the same way.
- **FR-005**: The look and behaviour of 3D MUST NOT change. Editing in 3D stays as spec 009 describes it.

**Only for looking**

- **FR-006**: In Scene, nothing in the home MUST be selectable, movable or changeable by pointing at it. Arrows, toolbars of the selection, highlights, guides and warning marks MUST NOT be shown.
- **FR-007**: What was selected MUST still be selected after going back to the plan or 3D. Its settings MUST NOT be shown in Scene.
- **FR-008**: Undo, redo and the choice of the floor MUST work in Scene. The scene MUST then show the home as it is, as after a change by an assistant. The usual messages MUST say what was done. What an assistant changed is outlined on the plan and in 3D, not in Scene.
- **FR-009**: Picking something to draw or place MUST show the plan with that tool active.

**Pencil and Coloured pencil**

- **FR-010**: Both styles MUST look drawn by hand on paper: uneven lines along the edges of walls, openings and furniture, and hatching in the shade. Only edges that can be seen from the viewpoint MUST be drawn.
- **FR-011**: Lines and hatching MUST stay on the surfaces while the viewpoint moves, and the same home MUST be drawn with the same lines each time.
- **FR-012**: Coloured pencil MUST add the colours of the materials to the same drawing.

**Realistic**

- **FR-013**: Realistic MUST show materials, sunlight through the openings, shadows, and soft light in the parts the sun doesn't reach. The viewpoint MUST stay free to move.
- **FR-014**: The sun MUST have one fixed direction for a home, the same in all styles, so that what is seen can be compared. Every room MUST be lit well enough to recognize what is in it, also without windows.
- **FR-015**: Walls and ceilings that are hidden to show the rooms MUST still keep out the light, so that the light in a room doesn't depend on the viewpoint.

**Photo**

- **FR-016**: Photo MUST make a still picture of the viewpoint, show it while it gets clearer, show how far it is, and stop by itself when it is finished. It MUST start when the viewpoint has been still for a moment.
- **FR-017**: While the viewpoint moves, Photo MUST show the Realistic style.
- **FR-018**: Making a picture MUST stop at once when the user moves, changes the style or leaves the scene, and MUST NOT hold up the rest of Archi.
- **FR-019**: A style that the computer or browser can't show MUST be offered as unavailable, with the reason in one sentence. The others MUST go on working.

**Saving a picture**

- **FR-028**: Users MUST be able to save the scene as an image file with one click, in every style that the computer can show, from outside and from inside a room.
- **FR-029**: The file MUST show what the canvas shows: the same viewpoint, framing and style, with the background of the style. It MUST NOT show controls, messages or a mark of Archi.
- **FR-030**: The file MUST be in a common format that opens without Archi, without visible loss of quality. Pencil, Coloured pencil and Realistic MUST be at least 3,000 pixels on the longer side, so that they can be printed. Photo MUST have the size in which it is made.
- **FR-031**: Pencil, Coloured pencil and Realistic MUST be saved finished. Photo MAY be saved before it is finished, and Archi MUST say so before the click.
- **FR-032**: The file MUST be named after the project and the style, and MUST be saved on the user's computer in the same way as other files from Archi. It MUST NOT hold anything about the user or the project besides the picture and its name, and MUST NOT be sent anywhere.

**Waiting**

- **FR-020**: While a style is being prepared, Archi MUST show a first picture or a simpler one, let the user move the viewpoint or leave, and say that the picture isn't finished.
- **FR-021**: After a change of the home, its new shape MUST show at once. Light and hatching MAY follow.
- **FR-022**: Someone who never opens Scene MUST NOT wait longer for Archi, the plan or 3D because of this feature.

**Materials**

- **FR-023**: Each kind of furniture, floors, walls and frames MUST have a look chosen by Archi, such as wood, fabric or plaster, the same in every project. Choosing colours and materials comes in a later feature, and Scene MUST use what is chosen there once it exists.

**Files, settings and use without the internet**

- **FR-024**: Looking at scenes MUST NOT change the project, its file or its undo history. The view and the style MUST NOT be saved in the project.
- **FR-025**: The style used last MUST be kept on the user's computer for all projects. The first time, it is Pencil. If it can't be kept, Pencil is used each time.
- **FR-026**: All styles MUST work without the internet where 3D does, and MUST NOT send anything or need an account. Everything they need MUST come with Archi.

**Screen**

- **FR-027**: The screen MUST keep the zones of the approved mockup. The mockup and `design/README.md` MUST be updated with the scene view and approved before it is built:

| Zone | New controls in this feature |
| --- | --- |
| View bar | Scene, beside 2D and 3D. Zoom, Fit and going inside work as in 3D |
| Left panel | In Scene: the four styles, and Save picture below them. It is also the place for later options, such as lights |
| Canvas | The scene in place of the plan, with one line that says when a picture isn't finished and how far it is, and the sentences about saving |
| By the selection | Nothing in Scene |
| Top bar, left rail, chat panel | Nothing new |

### Key Entities

- **Scene**: the home of the project, drawn in one style from the viewpoint. It is worked out, never stored.
- **Saved picture**: an image file of one scene. It belongs to the user, and Archi keeps no link to it.
- **Style**: a way of drawing a scene, with its name, its sample picture, and whether this computer can show it.
- **Look of a material**: how wood, fabric, plaster and so on appear. It belongs to Archi, not to the project.
- **User settings**: as in spec 009. This feature adds the style used last.

### Effects on the Rest of Archi

- **2D and 3D views**: unchanged, apart from the Scene button and the shared viewpoint.
- **Project model and saved projects**: unchanged.
- **MCP tools**: none is added or changed. What assistants change shows in the scene.
- **Export**: a saved picture is for looking at. It isn't the structured export of the constitution, which is still to come.

## Success Criteria *(mandatory)*

### Measurable Outcomes

The *reference floor* is the one of spec 009: 50 walls, 30 openings and 60 pieces. The *ordinary laptop* is one of the last five years.

- **SC-001**: At least 4 out of 5 people new to Archi, looking at a room in 3D, show it as a pencil sketch and go back to move a piece, in under 1 minute and without help.
- **SC-002**: At least 4 out of 5 people, asked where they would move a sofa, go to 3D or the plan after at most one try in Scene.
- **SC-003**: In 100% of the tested homes and styles, every wall, opening and piece is at the place, size and height that it has in 3D.
- **SC-004**: With the reference floor on an ordinary laptop, a first picture shows within 2 seconds after choosing any style. Pencil and Coloured pencil are finished within 5 seconds, and Realistic within 15 seconds.
- **SC-005**: With the same floor and laptop, turning and walking in Pencil, Coloured pencil and Realistic show at least 30 images per second in 95% of the time.
- **SC-006**: With one furnished room, on a computer that can make photos, a photo is finished within 1 minute, and at least 4 out of 5 people see no grain in it at its normal size.
- **SC-007**: After 1,000 random edits, undos, and switches of view and style, looking at scenes has changed no project, and each scene is the same as one made afresh.
- **SC-008**: Opening Archi, opening the plan and opening 3D take no longer than before this feature, to within 5%.
- **SC-009**: 100% of these checks pass in the downloaded Archi with the internet disconnected.
- **SC-010**: At least 4 out of 5 people prefer one of the styles to the 3D view for showing their home to someone else.
- **SC-011**: 100% of the saved pictures in the tested homes, styles and viewpoints open in the usual picture viewers of macOS, Windows and Linux, and show the same as the scene.
- **SC-012**: With the reference floor on an ordinary laptop, a finished scene in Pencil, Coloured pencil or Realistic is saved within 5 seconds after the click.
- **SC-013**: The project owner, comparing the result with the sample pictures and the updated mockup, confirms each style.

## Assumptions

- The assumptions of spec 009 about the user, the screen, the language and the units still apply.
- **Dependency**: the 3D view is delivered first, including going inside a room.
- The stories can be delivered one at a time. Each style is offered once it is ready. Photo needs Realistic, which it shows while the viewpoint moves.
- "Scene" is a working name. The mockup settles the names of the button and the styles, and the look of each material.
- The sample pictures show one room with a few kinds of furniture. The other kinds need their look too, and the bathroom and kitchen were not tried.
- The plan doesn't know where north is, so the direction of the sun is chosen by Archi and says nothing about the real light in the home.
- The times in SC-004 to SC-006 and SC-012, and the size in FR-030, are proposals. They were not measured with a whole floor or on an ordinary laptop, so planning starts with that. The trial took longer than SC-004 allows for one room in Realistic.
- **Out of scope, but likely next in Scene**: options for the light, such as the time of day, the direction of the sun and lamps.
- **Out of scope**: printing or sharing pictures from within Archi, choosing their size or format, films, changing anything by pointing in Scene, choosing colours and materials, more detailed furniture, surroundings seen through the windows, pictures of scenes for assistants, and phones and tablets.
- **Constitution**: I and II hold because all views show the same project, and VI because all styles work without the internet. IX needs the approved mockup of FR-027 before building. III, IV, VII and VIII aren't affected, because nothing can be changed in Scene.
