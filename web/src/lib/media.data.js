// Erzeugt von scripts/media.mjs aus scripts/media/selection.json – nicht von Hand ändern.
// Übungsbilder: Ordner unter /media, Zuordnung je Übung (Key) bzw. Cardio-Aktivität, Lücken ohne Bild.
export const MEDIA_SOURCES = {
	"wg": {
		"name": "Workout Guide",
		"author": "Bryl Lim",
		"authorUrl": "https://bryllim.com",
		"repo": "https://github.com/bryllim/workout-guide",
		"commit": "aac599224bb9780305239607ef98540b7e0ce389",
		"license": "CC BY-SA 4.0",
		"licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
		"changes": "Farben geändert (weiße Linien in der Textfarbe der App, currentColor), leeren Rand beschnitten, Pfade auf eine Nachkommastelle gerundet, Größenangaben entfernt, Nachweis als Metadaten ergänzt.",
		"licenseFiles": [
			"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/LICENSE-ASSETS",
			"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/ATTRIBUTION.md"
		],
		"upstream": {
			"name": "Everkinetic",
			"author": "Greg Priday",
			"license": "CC BY-SA 3.0/4.0",
			"licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
			"licenseUrl2": "https://creativecommons.org/licenses/by-sa/4.0/",
			"changes": "Rasterized on a transparent 512 × 512 canvas, recolored for monochrome display, and vector-traced."
		}
	},
	"ek": {
		"name": "Everkinetic",
		"author": "Greg Priday",
		"repo": "https://github.com/everkinetic/data",
		"commit": "446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6",
		"license": "CC BY-SA 3.0/4.0",
		"licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0/",
		"licenseUrl2": "https://creativecommons.org/licenses/by-sa/4.0/",
		"changes": "Farben geändert (weiße Flächen entfernt, dunkle Linien in der Textfarbe der App, currentColor), leeren Rand beschnitten, Pfade auf eine Nachkommastelle gerundet, Größenangaben entfernt, Nachweis als Metadaten ergänzt.",
		"licenseFiles": [
			"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/LICENSE.md",
			"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/README.md"
		]
	},
	"oea": {
		"name": "Open Exercise Art",
		"author": "Alex Mollard",
		"repo": "https://github.com/AlexMollard/Open-Exercise-Art",
		"commit": "0f11ea4680746970e58b83448cdcdb64e4fc2793",
		"license": "CC BY-SA 4.0",
		"licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
		"changes": "Datei unverändert; die App zeigt sie in ihrer Textfarbe (currentColor ist in der Datei schon gesetzt).",
		"licenseFiles": [
			"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/ATTRIBUTION.md",
			"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/PROVENANCE.md"
		],
		"upstream": {
			"name": "Vorlagen als Referenz",
			"author": "Everkinetic (Greg Priday), Workout Guide (Bryl Lim)",
			"license": "CC BY-SA 4.0",
			"licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
			"changes": "KI-generiert und einzeln geprüft (laut PROVENANCE.md); Posen und Geräte der Vorlagen dienten als Referenz.",
			"url": "https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/PROVENANCE.md"
		}
	}
};

export const MEDIA_ITEMS = {"cardio-rad":{"src":"wg","title":"Cycling","frames":[{"file":"cardio-rad/1.svg","v":"85eb9aa3b4","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-1.svg"},{"file":"cardio-rad/2.svg","v":"0f869d67d2","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-2.svg"},{"file":"cardio-rad/3.svg","v":"f39c1cc1b9","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-3.svg"}]},"cardio-crosstrainer":{"src":"wg","title":"Elliptical","frames":[{"file":"cardio-crosstrainer/1.svg","v":"15af18b100","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-1.svg"},{"file":"cardio-crosstrainer/2.svg","v":"d81d92a219","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-2.svg"},{"file":"cardio-crosstrainer/3.svg","v":"25b967fcbd","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-3.svg"}]},"cardio-laufband-gehen":{"src":"wg","title":"Walking","frames":[{"file":"cardio-laufband-gehen/1.svg","v":"31149679be","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-1.svg"},{"file":"cardio-laufband-gehen/2.svg","v":"99c7ac6353","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-2.svg"},{"file":"cardio-laufband-gehen/3.svg","v":"06ee8a583f","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-3.svg"}]},"cardio-laufband-laufen":{"src":"wg","title":"Running","frames":[{"file":"cardio-laufband-laufen/1.svg","v":"787872f057","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-1.svg"},{"file":"cardio-laufband-laufen/2.svg","v":"c6bee97b4e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-2.svg"},{"file":"cardio-laufband-laufen/3.svg","v":"7ff4c7c690","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-3.svg"}]},"cardio-rudern":{"src":"wg","title":"Rowing","frames":[{"file":"cardio-rudern/1.svg","v":"5781e0055f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-1.svg"},{"file":"cardio-rudern/2.svg","v":"c5df0045d9","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-2.svg"},{"file":"cardio-rudern/3.svg","v":"a543e7ddd2","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-3.svg"}]},"cardio-stepper":{"src":"wg","title":"Stair Climber","frames":[{"file":"cardio-stepper/1.svg","v":"03895f88d5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-1.svg"},{"file":"cardio-stepper/2.svg","v":"6ea54b4d64","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-2.svg"},{"file":"cardio-stepper/3.svg","v":"6478461fd3","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-3.svg"}]},"ar":{"src":"oea","title":"Dumbbell External Rotation","ai":true,"frames":[{"file":"ar/1.svg","v":"a4ebf172a3","label":"Einzelbild","frame":"dumbbell-external-rotation","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/dumbbell-external-rotation.svg"}]},"pa":{"src":"wg","title":"Band Pull-Apart","frames":[{"file":"pa/1.svg","v":"561ab72e8c","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-1.svg"},{"file":"pa/2.svg","v":"ecd9d98d77","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-2.svg"},{"file":"pa/3.svg","v":"a244f46aa8","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-3.svg"}]},"fp":{"src":"wg","title":"Face Pull","frames":[{"file":"fp/1.svg","v":"bfd21955e0","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull/frame-2.svg"},{"file":"fp/2.svg","v":"649bbd90e5","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull/frame-3.svg"}]},"bp":{"src":"wg","title":"Leg Press","frames":[{"file":"bp/1.svg","v":"f5f7a9e3a5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press/frame-1.svg","up":{"title":"0127-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0127-tension.svg"}},{"file":"bp/2.svg","v":"37300d1eff","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press/frame-2.svg"},{"file":"bp/3.svg","v":"bdc5709174","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press/frame-3.svg"}]},"lz":{"src":"wg","title":"Close-Grip Lat Pulldown","frames":[{"file":"lz/1.svg","v":"9024b0fa2f","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-lat-pulldown/frame-1.svg","up":{"title":"0096-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0096-tension.svg"}},{"file":"lz/2.svg","v":"889a401281","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-lat-pulldown/frame-2.svg"}]},"ru":{"src":"wg","title":"Seated Cable Row","frames":[{"file":"ru/1.svg","v":"4dd6c971fc","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-row/frame-1.svg","up":{"title":"0025-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0025-tension.svg"}},{"file":"ru/2.svg","v":"c90d936d01","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-row/frame-2.svg"},{"file":"ru/3.svg","v":"f8c5f4b34c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-row/frame-3.svg"}]},"bi":{"src":"wg","title":"Cable Curl","frames":[{"file":"bi/1.svg","v":"43c60f4cb7","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-curl/frame-1.svg","up":{"title":"0212-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0212-tension.svg"}},{"file":"bi/2.svg","v":"f6b1a3c352","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-curl/frame-2.svg"},{"file":"bi/3.svg","v":"4619fb4ce7","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-curl/frame-3.svg"}]},"tr":{"src":"wg","title":"Rope Tricep Pushdown","frames":[{"file":"tr/1.svg","v":"066368d665","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rope-tricep-pushdown/frame-1.svg","up":{"title":"0206-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0206-tension.svg"}},{"file":"tr/2.svg","v":"b11efc257d","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rope-tricep-pushdown/frame-2.svg"},{"file":"tr/3.svg","v":"88b35307ba","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rope-tricep-pushdown/frame-3.svg"}]},"hy":{"src":"wg","title":"Back Extension","frames":[{"file":"hy/1.svg","v":"009f6b79e8","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/back-extension/frame-1.svg","up":{"title":"0103-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0103-tension.svg"}},{"file":"hy/2.svg","v":"f4ef5c63ea","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/back-extension/frame-2.svg"},{"file":"hy/3.svg","v":"52fc842850","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/back-extension/frame-3.svg"}]},"z2":{"src":"wg","title":"Treadmill Incline Walk","frames":[{"file":"z2/1.svg","v":"a3c2a41276","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-1.svg"},{"file":"z2/2.svg","v":"0e325f5c88","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-2.svg"},{"file":"z2/3.svg","v":"a5a71ebb38","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-3.svg"}]},"gs":{"src":"wg","title":"Goblet Squat","frames":[{"file":"gs/1.svg","v":"2659c2f3a0","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-1.svg"},{"file":"gs/2.svg","v":"3351bed9a5","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-2.svg"},{"file":"gs/3.svg","v":"52cfc3aa04","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-3.svg"}]},"bst":{"src":"wg","title":"Leg Extension","frames":[{"file":"bst/1.svg","v":"8b4616e8ee","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-extension/frame-1.svg","up":{"title":"0142-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0142-tension.svg"}},{"file":"bst/2.svg","v":"b7b84b77a9","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-extension/frame-2.svg"},{"file":"bst/3.svg","v":"62f8c5bc99","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-extension/frame-3.svg"}]},"kz":{"src":"wg","title":"Assisted Pull-up","frames":[{"file":"kz/1.svg","v":"5e99880d0e","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-pull-up/frame-1.svg"},{"file":"kz/2.svg","v":"f6983a34d6","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-pull-up/frame-2.svg"}]},"lse":{"src":"wg","title":"Incline Push-up","frames":[{"file":"lse/1.svg","v":"aa0edabf92","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-1.svg"},{"file":"lse/2.svg","v":"2c720dea24","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-2.svg"},{"file":"lse/3.svg","v":"95a0830243","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-3.svg"}]},"rmb":{"src":"wg","title":"Machine Row","frames":[{"file":"rmb/1.svg","v":"83190fb2b6","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-1.svg"},{"file":"rmb/2.svg","v":"f0872b283b","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-2.svg"},{"file":"rmb/3.svg","v":"45a1a9c92b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-3.svg"}]},"kr":{"src":"wg","title":"One-Arm Dumbbell Row","frames":[{"file":"kr/1.svg","v":"2f0e2cc408","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-1.svg"},{"file":"kr/2.svg","v":"e55d5e1b46","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-2.svg"},{"file":"kr/3.svg","v":"6623d8770a","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-3.svg"}]},"bim":{"src":"wg","title":"Preacher Curl","frames":[{"file":"bim/1.svg","v":"f50bc83d72","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/preacher-curl/frame-1.svg","up":{"title":"0236-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0236-tension.svg"}},{"file":"bim/2.svg","v":"cc9cae1ce5","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/preacher-curl/frame-2.svg"},{"file":"bim/3.svg","v":"0f0ea342a7","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/preacher-curl/frame-3.svg"}]},"kc":{"src":"wg","title":"Bicep Curl","frames":[{"file":"kc/1.svg","v":"f0be1543d7","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicep-curl/frame-1.svg","up":{"title":"0224-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0224-tension.svg"}},{"file":"kc/2.svg","v":"b4493bd98a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicep-curl/frame-2.svg"},{"file":"kc/3.svg","v":"0c27f0b822","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicep-curl/frame-3.svg"}]},"tpe":{"src":"ek","title":"One Arm Tricep Extension with Cable","frames":[{"file":"tpe/1.svg","v":"fa260aa3eb","label":"Ausgangsstellung","frame":"0166-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0166-relaxation.svg"},{"file":"tpe/2.svg","v":"44114beccb","label":"Endstellung","frame":"0166-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0166-tension.svg"}]},"trm":{"src":"ek","title":"Triceps Extension: Machine","frames":[{"file":"trm/1.svg","v":"e543a098d4","label":"Ausgangsstellung","frame":"0210-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0210-relaxation.svg"},{"file":"trm/2.svg","v":"e8bbbc67e0","label":"Endstellung","frame":"0210-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0210-tension.svg"}]},"bd":{"src":"wg","title":"Bird Dog","frames":[{"file":"bd/1.svg","v":"3e258745c3","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-1.svg"},{"file":"bd/2.svg","v":"bc09b6fb8a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-2.svg"},{"file":"bd/3.svg","v":"bbd839b8ae","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-3.svg"}]},"plk":{"src":"wg","title":"Plank","frames":[{"file":"plk/1.svg","v":"b16e4e4dc9","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-1.svg"},{"file":"plk/2.svg","v":"60606fcfb7","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-2.svg"},{"file":"plk/3.svg","v":"b9951e82e8","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-3.svg"}]},"dh_hb":{"src":"wg","title":"Kneeling Hip Flexor Stretch","frames":[{"file":"dh_hb/1.svg","v":"21e2afe06d","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-1.svg"},{"file":"dh_hb/2.svg","v":"22a8cb9b8e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-2.svg"},{"file":"dh_hb/3.svg","v":"64e123c68f","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-3.svg"}]},"dh_wa":{"src":"wg","title":"Wall Calf Stretch","frames":[{"file":"dh_wa/1.svg","v":"a6364f8b49","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-1.svg"},{"file":"dh_wa/2.svg","v":"454fa5d6c4","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-2.svg"},{"file":"dh_wa/3.svg","v":"11fa394d44","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-3.svg"}]},"bbm":{"src":"wg","title":"Seated Leg Curl","frames":[{"file":"bbm/1.svg","v":"bbc0ce7a85","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-leg-curl/frame-1.svg","up":{"title":"0119-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0119-tension.svg"}},{"file":"bbm/2.svg","v":"543da822ca","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-leg-curl/frame-2.svg"},{"file":"bbm/3.svg","v":"db7ea70c67","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-leg-curl/frame-3.svg"}]},"wh":{"src":"wg","title":"Leg Press Calf Raise","frames":[{"file":"wh/1.svg","v":"db3f63923a","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press-calf-raise/frame-1.svg","up":{"title":"0273-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0273-tension.svg"}},{"file":"wh/2.svg","v":"9ff1bc66d5","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press-calf-raise/frame-2.svg"},{"file":"wh/3.svg","v":"701867bbcc","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press-calf-raise/frame-3.svg"}]},"gb":{"src":"wg","title":"Glute Bridge","frames":[{"file":"gb/1.svg","v":"3a6c6a5722","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-1.svg","up":{"title":"0109-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0109-tension.svg"}},{"file":"gb/2.svg","v":"586d11c82f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-2.svg"},{"file":"gb/3.svg","v":"a58ab0e650","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-3.svg"}]},"ssk":{"src":"wg","title":"Split Squat","frames":[{"file":"ssk/1.svg","v":"8629439350","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-1.svg"},{"file":"ssk/2.svg","v":"7347446682","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-2.svg"},{"file":"ssk/3.svg","v":"008f345740","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-3.svg"}]},"pp":{"src":"wg","title":"Pallof Press","frames":[{"file":"pp/1.svg","v":"59cdcae25c","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pallof-press/frame-1.svg"},{"file":"pp/2.svg","v":"3e707d5913","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pallof-press/frame-3.svg"}]},"db":{"src":"wg","title":"Dead Bug","frames":[{"file":"db/1.svg","v":"40d7ee7353","label":"Einzelbild","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dead-bug/frame-3.svg"}]}};

export const MEDIA_BY_KEY = {
	"warm": {
		"dir": "cardio-crosstrainer",
		"fit": "ähnlich",
		"note": "Beispiel Crosstrainer; Rad oder Laufband gehen genauso."
	},
	"ar": {
		"dir": "ar",
		"fit": "ähnlich",
		"note": "Abgebildet mit Kurzhantel statt am Kabelzug."
	},
	"pa": {
		"dir": "pa",
		"fit": "ähnlich",
		"note": "Abgebildet mit Band statt am Kabelzug."
	},
	"fp": {
		"dir": "fp",
		"fit": "genau"
	},
	"bp": {
		"dir": "bp",
		"fit": "genau"
	},
	"lz": {
		"dir": "lz",
		"fit": "genau"
	},
	"lzk": {
		"dir": "lz",
		"fit": "ähnlich",
		"note": "Abgebildet an der Latzugmaschine statt kniend am Kabelturm."
	},
	"ru": {
		"dir": "ru",
		"fit": "genau"
	},
	"bi": {
		"dir": "bi",
		"fit": "genau"
	},
	"tr": {
		"dir": "tr",
		"fit": "genau"
	},
	"hy": {
		"dir": "hy",
		"fit": "genau"
	},
	"z2": {
		"dir": "z2",
		"fit": "ähnlich",
		"label": "Laufband mit Steigung",
		"note": "Beispiel Laufband mit Steigung; Rad oder Crosstrainer gehen genauso."
	},
	"gs": {
		"dir": "gs",
		"fit": "genau"
	},
	"bst": {
		"dir": "bst",
		"fit": "genau"
	},
	"kz": {
		"dir": "kz",
		"fit": "ähnlich",
		"note": "Abgebildet mit breitem Obergriff statt neutralem Griff."
	},
	"lse": {
		"dir": "lse",
		"fit": "genau"
	},
	"rmb": {
		"dir": "rmb",
		"fit": "genau"
	},
	"kr": {
		"dir": "kr",
		"fit": "genau",
		"note": "Im letzten Bild ist der Arm ganz gestreckt – unten nicht ganz aushängen."
	},
	"bim": {
		"dir": "bim",
		"fit": "genau"
	},
	"kc": {
		"dir": "kc",
		"fit": "genau"
	},
	"tpe": {
		"dir": "tpe",
		"fit": "genau"
	},
	"trm": {
		"dir": "trm",
		"fit": "genau",
		"note": "Andere Bauart: Die Arme strecken nach vorn statt nach unten."
	},
	"bd": {
		"dir": "bd",
		"fit": "genau"
	},
	"plk": {
		"dir": "plk",
		"fit": "genau"
	},
	"dh_hb": {
		"dir": "dh_hb",
		"fit": "genau"
	},
	"dh_wa": {
		"dir": "dh_wa",
		"fit": "genau"
	},
	"bbm": {
		"dir": "bbm",
		"fit": "genau"
	},
	"wh": {
		"dir": "wh",
		"fit": "genau"
	},
	"gb": {
		"dir": "gb",
		"fit": "genau"
	},
	"ssk": {
		"dir": "ssk",
		"fit": "genau"
	},
	"pp": {
		"dir": "pp",
		"fit": "genau"
	},
	"db": {
		"dir": "db",
		"fit": "genau",
		"note": "Nur die Ausgangsstellung: Die Arme bleiben senkrecht über den Schultern."
	}
};

export const MEDIA_BY_ACTIVITY = {
	"rad": {
		"dir": "cardio-rad",
		"fit": "ähnlich",
		"note": "Abgebildet ist ein Indoor-Rad, kein Ergometer."
	},
	"crosstrainer": {
		"dir": "cardio-crosstrainer",
		"fit": "genau"
	},
	"laufband_gehen": {
		"dir": "cardio-laufband-gehen",
		"fit": "genau"
	},
	"laufband_laufen": {
		"dir": "cardio-laufband-laufen",
		"fit": "genau"
	},
	"rudern": {
		"dir": "cardio-rudern",
		"fit": "genau"
	},
	"stepper": {
		"dir": "cardio-stepper",
		"fit": "ähnlich",
		"note": "Abgebildet ist ein Treppensteiger."
	}
};

export const MEDIA_GAPS = ["br","bpk","rsm","dh_bb","dh_ge","rf"];
