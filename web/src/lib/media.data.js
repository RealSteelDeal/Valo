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

export const MEDIA_ITEMS = {"cardio-rad":{"src":"wg","title":"Cycling","frames":[{"file":"cardio-rad/1.svg","v":"85eb9aa3b4","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-1.svg"},{"file":"cardio-rad/2.svg","v":"0f869d67d2","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-2.svg"},{"file":"cardio-rad/3.svg","v":"f39c1cc1b9","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-3.svg"}]},"cardio-crosstrainer":{"src":"wg","title":"Elliptical","frames":[{"file":"cardio-crosstrainer/1.svg","v":"15af18b100","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-1.svg"},{"file":"cardio-crosstrainer/2.svg","v":"d81d92a219","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-2.svg"},{"file":"cardio-crosstrainer/3.svg","v":"25b967fcbd","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-3.svg"}]},"cardio-laufband-gehen":{"src":"wg","title":"Walking","frames":[{"file":"cardio-laufband-gehen/1.svg","v":"31149679be","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-1.svg"},{"file":"cardio-laufband-gehen/2.svg","v":"99c7ac6353","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-2.svg"},{"file":"cardio-laufband-gehen/3.svg","v":"06ee8a583f","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-3.svg"}]},"cardio-laufband-laufen":{"src":"wg","title":"Running","frames":[{"file":"cardio-laufband-laufen/1.svg","v":"787872f057","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-1.svg"},{"file":"cardio-laufband-laufen/2.svg","v":"c6bee97b4e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-2.svg"},{"file":"cardio-laufband-laufen/3.svg","v":"7ff4c7c690","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-3.svg"}]},"cardio-rudern":{"src":"wg","title":"Rowing","frames":[{"file":"cardio-rudern/1.svg","v":"5781e0055f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-1.svg"},{"file":"cardio-rudern/2.svg","v":"c5df0045d9","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-2.svg"},{"file":"cardio-rudern/3.svg","v":"a543e7ddd2","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-3.svg"}]},"cardio-stepper":{"src":"wg","title":"Stair Climber","frames":[{"file":"cardio-stepper/1.svg","v":"03895f88d5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-1.svg"},{"file":"cardio-stepper/2.svg","v":"6ea54b4d64","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-2.svg"},{"file":"cardio-stepper/3.svg","v":"6478461fd3","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-3.svg"}]},"ar":{"src":"oea","title":"Dumbbell External Rotation","ai":true,"frames":[{"file":"ar/1.svg","v":"a4ebf172a3","label":"Einzelbild","frame":"dumbbell-external-rotation","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/dumbbell-external-rotation.svg"}]},"pa":{"src":"wg","title":"Band Pull-Apart","frames":[{"file":"pa/1.svg","v":"561ab72e8c","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-1.svg"},{"file":"pa/2.svg","v":"ecd9d98d77","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-2.svg"},{"file":"pa/3.svg","v":"a244f46aa8","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-3.svg"}]},"fp":{"src":"wg","title":"Face Pull","frames":[{"file":"fp/1.svg","v":"bfd21955e0","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull/frame-2.svg"},{"file":"fp/2.svg","v":"649bbd90e5","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull/frame-3.svg"}]},"bp":{"src":"wg","title":"Leg Press","frames":[{"file":"bp/1.svg","v":"f5f7a9e3a5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press/frame-1.svg","up":{"title":"0127-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0127-tension.svg"}},{"file":"bp/2.svg","v":"37300d1eff","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press/frame-2.svg"},{"file":"bp/3.svg","v":"bdc5709174","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press/frame-3.svg"}]},"lz":{"src":"wg","title":"Close-Grip Lat Pulldown","frames":[{"file":"lz/1.svg","v":"9024b0fa2f","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-lat-pulldown/frame-1.svg","up":{"title":"0096-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0096-tension.svg"}},{"file":"lz/2.svg","v":"889a401281","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-lat-pulldown/frame-2.svg"}]},"ru":{"src":"wg","title":"Seated Cable Row","frames":[{"file":"ru/1.svg","v":"4dd6c971fc","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-row/frame-1.svg","up":{"title":"0025-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0025-tension.svg"}},{"file":"ru/2.svg","v":"c90d936d01","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-row/frame-2.svg"},{"file":"ru/3.svg","v":"f8c5f4b34c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-row/frame-3.svg"}]},"bi":{"src":"wg","title":"Cable Curl","frames":[{"file":"bi/1.svg","v":"43c60f4cb7","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-curl/frame-1.svg","up":{"title":"0212-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0212-tension.svg"}},{"file":"bi/2.svg","v":"f6b1a3c352","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-curl/frame-2.svg"},{"file":"bi/3.svg","v":"4619fb4ce7","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-curl/frame-3.svg"}]},"tr":{"src":"wg","title":"Rope Tricep Pushdown","frames":[{"file":"tr/1.svg","v":"066368d665","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rope-tricep-pushdown/frame-1.svg","up":{"title":"0206-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0206-tension.svg"}},{"file":"tr/2.svg","v":"b11efc257d","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rope-tricep-pushdown/frame-2.svg"},{"file":"tr/3.svg","v":"88b35307ba","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rope-tricep-pushdown/frame-3.svg"}]},"hy":{"src":"wg","title":"Back Extension","frames":[{"file":"hy/1.svg","v":"009f6b79e8","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/back-extension/frame-1.svg","up":{"title":"0103-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0103-tension.svg"}},{"file":"hy/2.svg","v":"f4ef5c63ea","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/back-extension/frame-2.svg"},{"file":"hy/3.svg","v":"52fc842850","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/back-extension/frame-3.svg"}]},"z2":{"src":"wg","title":"Treadmill Incline Walk","frames":[{"file":"z2/1.svg","v":"a3c2a41276","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-1.svg"},{"file":"z2/2.svg","v":"0e325f5c88","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-2.svg"},{"file":"z2/3.svg","v":"a5a71ebb38","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-3.svg"}]},"gs":{"src":"wg","title":"Goblet Squat","frames":[{"file":"gs/1.svg","v":"2659c2f3a0","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-1.svg"},{"file":"gs/2.svg","v":"3351bed9a5","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-2.svg"},{"file":"gs/3.svg","v":"52cfc3aa04","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-3.svg"}]},"bst":{"src":"wg","title":"Leg Extension","frames":[{"file":"bst/1.svg","v":"8b4616e8ee","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-extension/frame-1.svg","up":{"title":"0142-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0142-tension.svg"}},{"file":"bst/2.svg","v":"b7b84b77a9","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-extension/frame-2.svg"},{"file":"bst/3.svg","v":"62f8c5bc99","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-extension/frame-3.svg"}]},"kz":{"src":"wg","title":"Assisted Pull-up","frames":[{"file":"kz/1.svg","v":"5e99880d0e","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-pull-up/frame-1.svg"},{"file":"kz/2.svg","v":"f6983a34d6","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-pull-up/frame-2.svg"}]},"lse":{"src":"wg","title":"Incline Push-up","frames":[{"file":"lse/1.svg","v":"aa0edabf92","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-1.svg"},{"file":"lse/2.svg","v":"2c720dea24","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-2.svg"},{"file":"lse/3.svg","v":"95a0830243","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-3.svg"}]},"rmb":{"src":"wg","title":"Machine Row","frames":[{"file":"rmb/1.svg","v":"83190fb2b6","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-1.svg"},{"file":"rmb/2.svg","v":"f0872b283b","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-2.svg"},{"file":"rmb/3.svg","v":"45a1a9c92b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-3.svg"}]},"kr":{"src":"wg","title":"One-Arm Dumbbell Row","frames":[{"file":"kr/1.svg","v":"2f0e2cc408","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-1.svg"},{"file":"kr/2.svg","v":"e55d5e1b46","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-2.svg"},{"file":"kr/3.svg","v":"6623d8770a","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-3.svg"}]},"bim":{"src":"wg","title":"Preacher Curl","frames":[{"file":"bim/1.svg","v":"f50bc83d72","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/preacher-curl/frame-1.svg","up":{"title":"0236-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0236-tension.svg"}},{"file":"bim/2.svg","v":"cc9cae1ce5","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/preacher-curl/frame-2.svg"},{"file":"bim/3.svg","v":"0f0ea342a7","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/preacher-curl/frame-3.svg"}]},"kc":{"src":"wg","title":"Bicep Curl","frames":[{"file":"kc/1.svg","v":"f0be1543d7","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicep-curl/frame-1.svg","up":{"title":"0224-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0224-tension.svg"}},{"file":"kc/2.svg","v":"b4493bd98a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicep-curl/frame-2.svg"},{"file":"kc/3.svg","v":"0c27f0b822","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicep-curl/frame-3.svg"}]},"tpe":{"src":"ek","title":"One Arm Tricep Extension with Cable","frames":[{"file":"tpe/1.svg","v":"fa260aa3eb","label":"Ausgangsstellung","frame":"0166-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0166-relaxation.svg"},{"file":"tpe/2.svg","v":"44114beccb","label":"Endstellung","frame":"0166-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0166-tension.svg"}]},"trm":{"src":"ek","title":"Triceps Extension: Machine","frames":[{"file":"trm/1.svg","v":"e543a098d4","label":"Ausgangsstellung","frame":"0210-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0210-relaxation.svg"},{"file":"trm/2.svg","v":"e8bbbc67e0","label":"Endstellung","frame":"0210-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0210-tension.svg"}]},"bd":{"src":"wg","title":"Bird Dog","frames":[{"file":"bd/1.svg","v":"3e258745c3","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-1.svg"},{"file":"bd/2.svg","v":"bc09b6fb8a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-2.svg"},{"file":"bd/3.svg","v":"bbd839b8ae","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-3.svg"}]},"plk":{"src":"wg","title":"Plank","frames":[{"file":"plk/1.svg","v":"b16e4e4dc9","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-1.svg"},{"file":"plk/2.svg","v":"60606fcfb7","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-2.svg"},{"file":"plk/3.svg","v":"b9951e82e8","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-3.svg"}]},"dh_hb":{"src":"wg","title":"Kneeling Hip Flexor Stretch","frames":[{"file":"dh_hb/1.svg","v":"21e2afe06d","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-1.svg"},{"file":"dh_hb/2.svg","v":"22a8cb9b8e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-2.svg"},{"file":"dh_hb/3.svg","v":"64e123c68f","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-3.svg"}]},"dh_wa":{"src":"wg","title":"Wall Calf Stretch","frames":[{"file":"dh_wa/1.svg","v":"a6364f8b49","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-1.svg"},{"file":"dh_wa/2.svg","v":"454fa5d6c4","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-2.svg"},{"file":"dh_wa/3.svg","v":"11fa394d44","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-3.svg"}]},"bbm":{"src":"wg","title":"Seated Leg Curl","frames":[{"file":"bbm/1.svg","v":"bbc0ce7a85","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-leg-curl/frame-1.svg","up":{"title":"0119-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0119-tension.svg"}},{"file":"bbm/2.svg","v":"543da822ca","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-leg-curl/frame-2.svg"},{"file":"bbm/3.svg","v":"db7ea70c67","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-leg-curl/frame-3.svg"}]},"wh":{"src":"wg","title":"Leg Press Calf Raise","frames":[{"file":"wh/1.svg","v":"db3f63923a","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press-calf-raise/frame-1.svg","up":{"title":"0273-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0273-tension.svg"}},{"file":"wh/2.svg","v":"9ff1bc66d5","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press-calf-raise/frame-2.svg"},{"file":"wh/3.svg","v":"701867bbcc","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/leg-press-calf-raise/frame-3.svg"}]},"gb":{"src":"wg","title":"Glute Bridge","frames":[{"file":"gb/1.svg","v":"3a6c6a5722","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-1.svg","up":{"title":"0109-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0109-tension.svg"}},{"file":"gb/2.svg","v":"586d11c82f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-2.svg"},{"file":"gb/3.svg","v":"a58ab0e650","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-3.svg"}]},"ssk":{"src":"wg","title":"Split Squat","frames":[{"file":"ssk/1.svg","v":"8629439350","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-1.svg"},{"file":"ssk/2.svg","v":"7347446682","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-2.svg"},{"file":"ssk/3.svg","v":"008f345740","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-3.svg"}]},"pp":{"src":"wg","title":"Pallof Press","frames":[{"file":"pp/1.svg","v":"59cdcae25c","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pallof-press/frame-1.svg"},{"file":"pp/2.svg","v":"3e707d5913","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pallof-press/frame-3.svg"}]},"db":{"src":"wg","title":"Dead Bug","frames":[{"file":"db/1.svg","v":"40d7ee7353","label":"Einzelbild","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dead-bug/frame-3.svg"}]},"lh_bank":{"src":"wg","title":"Bench Press","frames":[{"file":"lh_bank/1.svg","v":"30d941499c","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bench-press/frame-1.svg","up":{"title":"0042-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0042-tension.svg"}},{"file":"lh_bank/2.svg","v":"536f09f5e7","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bench-press/frame-2.svg"},{"file":"lh_bank/3.svg","v":"a73fc9d26a","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bench-press/frame-3.svg"}]},"lh_schraeg":{"src":"wg","title":"Incline Bench Press","frames":[{"file":"lh_schraeg/1.svg","v":"b551350894","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-bench-press/frame-1.svg","up":{"title":"0043-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0043-tension.svg"}},{"file":"lh_schraeg/2.svg","v":"444382ea20","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-bench-press/frame-2.svg"},{"file":"lh_schraeg/3.svg","v":"015ff637db","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-bench-press/frame-3.svg"}]},"lh_eng":{"src":"wg","title":"Close-Grip Bench Press","frames":[{"file":"lh_eng/1.svg","v":"e7db5492db","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-bench-press/frame-1.svg","up":{"title":"0049-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0049-tension.svg"}},{"file":"lh_eng/2.svg","v":"fdca5ebe64","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-bench-press/frame-2.svg"},{"file":"lh_eng/3.svg","v":"11b16e59e0","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-bench-press/frame-3.svg"}]},"lh_kniebeuge":{"src":"wg","title":"Squat","frames":[{"file":"lh_kniebeuge/1.svg","v":"d8f8cb72d9","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/squat/frame-1.svg","up":{"title":"0122-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0122-tension.svg"}},{"file":"lh_kniebeuge/2.svg","v":"6c34f85af2","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/squat/frame-2.svg"},{"file":"lh_kniebeuge/3.svg","v":"1eebd19ad6","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/squat/frame-3.svg"}]},"lh_front":{"src":"wg","title":"Front Squat","frames":[{"file":"lh_front/1.svg","v":"79c70825df","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/front-squat/frame-1.svg","up":{"title":"0138-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0138-tension.svg"}},{"file":"lh_front/2.svg","v":"e1a79bbb45","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/front-squat/frame-2.svg"},{"file":"lh_front/3.svg","v":"79f6d788db","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/front-squat/frame-3.svg"}]},"lh_kreuz":{"src":"wg","title":"Deadlift","frames":[{"file":"lh_kreuz/1.svg","v":"062699cd15","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/deadlift/frame-1.svg","up":{"title":"0099-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0099-tension.svg"}},{"file":"lh_kreuz/2.svg","v":"ededfc2614","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/deadlift/frame-2.svg"},{"file":"lh_kreuz/3.svg","v":"da851b5678","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/deadlift/frame-3.svg"}]},"lh_rdl":{"src":"wg","title":"Romanian Deadlift","frames":[{"file":"lh_rdl/1.svg","v":"f13776bb3c","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/romanian-deadlift/frame-1.svg","up":{"title":"0118-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0118-tension.svg"}},{"file":"lh_rdl/2.svg","v":"65b8cbe36f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/romanian-deadlift/frame-2.svg"},{"file":"lh_rdl/3.svg","v":"55d5a702b4","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/romanian-deadlift/frame-3.svg"}]},"lh_goodm":{"src":"wg","title":"Good Morning","frames":[{"file":"lh_goodm/1.svg","v":"0687959d34","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/good-morning/frame-1.svg","up":{"title":"0101-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0101-tension.svg"}},{"file":"lh_goodm/2.svg","v":"187232be08","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/good-morning/frame-2.svg"},{"file":"lh_goodm/3.svg","v":"5e113fc957","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/good-morning/frame-3.svg"}]},"lh_rudern":{"src":"wg","title":"Barbell Row","frames":[{"file":"lh_rudern/1.svg","v":"a378055d08","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/barbell-row/frame-1.svg","up":{"title":"0026-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0026-tension.svg"}},{"file":"lh_rudern/2.svg","v":"c4e7b8bca3","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/barbell-row/frame-2.svg"},{"file":"lh_rudern/3.svg","v":"658a7bc8ba","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/barbell-row/frame-3.svg"}]},"lh_schulter":{"src":"wg","title":"Overhead Press","frames":[{"file":"lh_schulter/1.svg","v":"9e480c030e","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-press/frame-1.svg"},{"file":"lh_schulter/2.svg","v":"5d03924f6a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-press/frame-2.svg"},{"file":"lh_schulter/3.svg","v":"719e749677","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-press/frame-3.svg"}]},"lh_curl":{"src":"ek","title":"Biceps Curl: Barbell","frames":[{"file":"lh_curl/1.svg","v":"434aced25f","label":"Ausgangsstellung","frame":"0211-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0211-relaxation.svg"},{"file":"lh_curl/2.svg","v":"00cd2e955b","label":"Endstellung","frame":"0211-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0211-tension.svg"}]},"lh_hipthrust":{"src":"wg","title":"Hip Thrust","frames":[{"file":"lh_hipthrust/1.svg","v":"abb7117d22","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust/frame-1.svg"},{"file":"lh_hipthrust/2.svg","v":"7077f990ff","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust/frame-2.svg"},{"file":"lh_hipthrust/3.svg","v":"55cc049289","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust/frame-3.svg"}]},"lh_ausfall":{"src":"ek","title":"Lunges: Barbell","frames":[{"file":"lh_ausfall/1.svg","v":"898dd81b75","label":"Ausgangsstellung","frame":"0114-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0114-relaxation.svg"},{"file":"lh_ausfall/2.svg","v":"068a814d79","label":"Endstellung","frame":"0114-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0114-tension.svg"}]},"lh_landmine":{"src":"wg","title":"Landmine Press","frames":[{"file":"lh_landmine/1.svg","v":"b539d21571","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press/frame-1.svg"},{"file":"lh_landmine/2.svg","v":"46036a7b10","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press/frame-2.svg"},{"file":"lh_landmine/3.svg","v":"cb70337e73","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press/frame-3.svg"}]},"sz_curl":{"src":"wg","title":"EZ-Bar Curl","frames":[{"file":"sz_curl/1.svg","v":"613e034f00","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/ez-bar-curl/frame-1.svg","up":{"title":"0226-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0226-tension.svg"}},{"file":"sz_curl/2.svg","v":"4bb07d92fe","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/ez-bar-curl/frame-2.svg"},{"file":"sz_curl/3.svg","v":"0d21dd9b7b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/ez-bar-curl/frame-3.svg"}]},"sz_french":{"src":"wg","title":"Skull Crusher","frames":[{"file":"sz_french/1.svg","v":"e7c1ab3845","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/skull-crusher/frame-1.svg","up":{"title":"0183-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0183-tension.svg"}},{"file":"sz_french/2.svg","v":"30ea4c29a4","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/skull-crusher/frame-2.svg"},{"file":"sz_french/3.svg","v":"cb50b48890","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/skull-crusher/frame-3.svg"}]},"kh_bank":{"src":"wg","title":"Dumbbell Bench Press","frames":[{"file":"kh_bank/1.svg","v":"49689896bd","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-bench-press/frame-1.svg","up":{"title":"0055-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0055-tension.svg"}},{"file":"kh_bank/2.svg","v":"33af2a4e41","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-bench-press/frame-2.svg"},{"file":"kh_bank/3.svg","v":"8f4bda9323","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-bench-press/frame-3.svg"}]},"kh_schraeg":{"src":"wg","title":"Incline Dumbbell Press","frames":[{"file":"kh_schraeg/1.svg","v":"1e83df5552","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-dumbbell-press/frame-1.svg","up":{"title":"0061-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0061-tension.svg"}},{"file":"kh_schraeg/2.svg","v":"54ae36decf","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-dumbbell-press/frame-2.svg"},{"file":"kh_schraeg/3.svg","v":"47abedf07b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-dumbbell-press/frame-3.svg"}]},"kh_fly":{"src":"wg","title":"Dumbbell Fly","frames":[{"file":"kh_fly/1.svg","v":"620e75a0cc","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-fly/frame-1.svg","up":{"title":"0056-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0056-tension.svg"}},{"file":"kh_fly/2.svg","v":"fa2702fdef","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-fly/frame-3.svg"}]},"kh_schulter":{"src":"wg","title":"Dumbbell Seated Shoulder Press","frames":[{"file":"kh_schulter/1.svg","v":"39f81bbc7f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-dumbbell-press/frame-1.svg"},{"file":"kh_schulter/2.svg","v":"0d6b53324b","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-dumbbell-press/frame-2.svg"},{"file":"kh_schulter/3.svg","v":"72c2e9d7e6","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-dumbbell-press/frame-3.svg"}]},"kh_seit":{"src":"wg","title":"Lateral Raise","frames":[{"file":"kh_seit/1.svg","v":"7451b8b5c6","label":"Einzelbild","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-raise/frame-3.svg"}]},"kh_front":{"src":"wg","title":"Front Raise","frames":[{"file":"kh_front/1.svg","v":"a57f61028c","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/front-raise/frame-1.svg","up":{"title":"0033-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0033-tension.svg"}},{"file":"kh_front/2.svg","v":"618071dbba","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/front-raise/frame-2.svg"},{"file":"kh_front/3.svg","v":"1d1b13b500","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/front-raise/frame-3.svg"}]},"kh_revfly":{"src":"ek","title":"Bent Over Rear Deltoid Raise With Head On Bench","frames":[{"file":"kh_revfly/1.svg","v":"8427cd5291","label":"Ausgangsstellung","frame":"0032-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0032-relaxation.svg"},{"file":"kh_revfly/2.svg","v":"8815f895ae","label":"Endstellung","frame":"0032-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0032-tension.svg"}]},"kh_rudern_sb":{"src":"oea","title":"Chest Supported Row","ai":true,"frames":[{"file":"kh_rudern_sb/1.svg","v":"03aa61f869","label":"Einzelbild","frame":"chest-supported-row","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/chest-supported-row.svg"}]},"kh_hammer":{"src":"wg","title":"Hammer Curl","frames":[{"file":"kh_hammer/1.svg","v":"aab1f8ff02","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hammer-curl/frame-1.svg","up":{"title":"0227-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0227-tension.svg"}},{"file":"kh_hammer/2.svg","v":"ed57833c22","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hammer-curl/frame-2.svg"},{"file":"kh_hammer/3.svg","v":"68b34a15bd","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hammer-curl/frame-3.svg"}]},"kh_konz":{"src":"wg","title":"Concentration Curl","frames":[{"file":"kh_konz/1.svg","v":"4d760883f5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/concentration-curl/frame-1.svg","up":{"title":"0220-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0220-tension.svg"}},{"file":"kh_konz/2.svg","v":"2b339965cc","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/concentration-curl/frame-2.svg"},{"file":"kh_konz/3.svg","v":"16d014b4fd","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/concentration-curl/frame-3.svg"}]},"kh_kickback":{"src":"wg","title":"Tricep Kickback","frames":[{"file":"kh_kickback/1.svg","v":"eef2fff30d","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/tricep-kickback/frame-1.svg","up":{"title":"0204-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0204-tension.svg"}},{"file":"kh_kickback/2.svg","v":"be6de2bfc6","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/tricep-kickback/frame-2.svg"},{"file":"kh_kickback/3.svg","v":"753ed62ef7","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/tricep-kickback/frame-3.svg"}]},"kh_trizeps_ok":{"src":"wg","title":"Dumbbell Overhead Tricep Extension","frames":[{"file":"kh_trizeps_ok/1.svg","v":"84dd741104","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-overhead-tricep-extension/frame-1.svg","up":{"title":"0194-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0194-tension.svg"}},{"file":"kh_trizeps_ok/2.svg","v":"6e1833f36c","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-overhead-tricep-extension/frame-2.svg"},{"file":"kh_trizeps_ok/3.svg","v":"aa7f7d879c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-overhead-tricep-extension/frame-3.svg"}]},"kh_rdl":{"src":"wg","title":"Dumbbell Romanian Deadlift","frames":[{"file":"kh_rdl/1.svg","v":"1c20484d87","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-romanian-deadlift/frame-1.svg"},{"file":"kh_rdl/2.svg","v":"4a3dd4cfb8","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-romanian-deadlift/frame-2.svg"},{"file":"kh_rdl/3.svg","v":"315e78abe1","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-romanian-deadlift/frame-3.svg"}]},"kh_shrug":{"src":"wg","title":"Dumbbell Shrug","frames":[{"file":"kh_shrug/1.svg","v":"c40564fcec","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-shrug/frame-1.svg","up":{"title":"0005-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0005-tension.svg"}},{"file":"kh_shrug/2.svg","v":"432e5b754d","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-shrug/frame-2.svg"},{"file":"kh_shrug/3.svg","v":"a6d6fb914c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-shrug/frame-3.svg"}]},"kh_farmer":{"src":"wg","title":"Farmer Carry","frames":[{"file":"kh_farmer/1.svg","v":"ace62b9811","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/farmer-carry/frame-1.svg"},{"file":"kh_farmer/2.svg","v":"91a7d9660e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/farmer-carry/frame-2.svg"},{"file":"kh_farmer/3.svg","v":"f7aa7a7c2b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/farmer-carry/frame-3.svg"}]},"kh_boden":{"src":"ek","title":"One Arm Barbell Floor Press","frames":[{"file":"kh_boden/1.svg","v":"78a365335a","label":"Ausgangsstellung","frame":"0070-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0070-relaxation.svg"},{"file":"kh_boden/2.svg","v":"4eb11ffc6c","label":"Endstellung","frame":"0070-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0070-tension.svg"}]},"kb_crossover":{"src":"wg","title":"Cable Fly","frames":[{"file":"kb_crossover/1.svg","v":"380cd7f2dc","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-fly/frame-1.svg","up":{"title":"0048-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0048-tension.svg"}},{"file":"kb_crossover/2.svg","v":"269ce5b85b","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-fly/frame-2.svg"}]},"kb_seit":{"src":"wg","title":"Cable Lateral Raise","frames":[{"file":"kb_seit/1.svg","v":"ad43c62ab9","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-lateral-raise/frame-3.svg"},{"file":"kb_seit/2.svg","v":"ad28eaa836","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-lateral-raise/frame-2.svg"}]},"kb_armzug":{"src":"wg","title":"Straight-Arm Pulldown","frames":[{"file":"kb_armzug/1.svg","v":"6617273d18","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/straight-arm-pulldown/frame-1.svg","up":{"title":"0092-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0092-tension.svg"}},{"file":"kb_armzug/2.svg","v":"553875dcfd","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/straight-arm-pulldown/frame-2.svg"},{"file":"kb_armzug/3.svg","v":"68e00f436b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/straight-arm-pulldown/frame-3.svg"}]},"kb_crunch":{"src":"wg","title":"Cable Crunch","frames":[{"file":"kb_crunch/1.svg","v":"eca3e5d941","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-crunch/frame-1.svg","up":{"title":"0288-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0288-tension.svg"}},{"file":"kb_crunch/2.svg","v":"e41fb67459","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-crunch/frame-2.svg"},{"file":"kb_crunch/3.svg","v":"f08da1e75c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-crunch/frame-3.svg"}]},"kb_kickback":{"src":"wg","title":"Cable Kickback","frames":[{"file":"kb_kickback/1.svg","v":"bf52a47d06","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-kickback/frame-1.svg","up":{"title":"0112-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0112-tension.svg"}},{"file":"kb_kickback/2.svg","v":"aa86b54089","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-kickback/frame-2.svg"},{"file":"kb_kickback/3.svg","v":"33c7e1107a","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-kickback/frame-3.svg"}]},"ma_butterfly":{"src":"wg","title":"Pec Deck","frames":[{"file":"ma_butterfly/1.svg","v":"81fa253692","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck/frame-1.svg"},{"file":"ma_butterfly/2.svg","v":"7dfef1ff04","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck/frame-2.svg"},{"file":"ma_butterfly/3.svg","v":"cc34de136c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck/frame-3.svg"}]},"ma_schulter":{"src":"wg","title":"Machine Shoulder Press","frames":[{"file":"ma_schulter/1.svg","v":"ef4ae97842","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-shoulder-press/frame-1.svg"},{"file":"ma_schulter/2.svg","v":"e1e5d22a73","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-shoulder-press/frame-2.svg"},{"file":"ma_schulter/3.svg","v":"39114520ed","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-shoulder-press/frame-3.svg"}]},"ma_hack":{"src":"wg","title":"Hack Squat","frames":[{"file":"ma_hack/1.svg","v":"685ce424b7","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hack-squat/frame-1.svg","up":{"title":"0123-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0123-tension.svg"}},{"file":"ma_hack/2.svg","v":"a0c901363f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hack-squat/frame-2.svg"},{"file":"ma_hack/3.svg","v":"96e855e5b1","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hack-squat/frame-3.svg"}]},"ma_beinb_l":{"src":"wg","title":"Lying Leg Curl","frames":[{"file":"ma_beinb_l/1.svg","v":"33e755568f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lying-leg-curl/frame-1.svg","up":{"title":"0117-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0117-tension.svg"}},{"file":"ma_beinb_l/2.svg","v":"c1e7ee483f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lying-leg-curl/frame-2.svg"},{"file":"ma_beinb_l/3.svg","v":"e3f3ac68df","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lying-leg-curl/frame-3.svg"}]},"ma_abd":{"src":"wg","title":"Hip Abduction Machine","frames":[{"file":"ma_abd/1.svg","v":"50c8f99fe2","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-abduction-machine/frame-1.svg"},{"file":"ma_abd/2.svg","v":"eaba6455ad","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-abduction-machine/frame-2.svg"},{"file":"ma_abd/3.svg","v":"e61d2dfde6","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-abduction-machine/frame-3.svg"}]},"ma_waden_st":{"src":"wg","title":"Standing Calf Raise","frames":[{"file":"ma_waden_st/1.svg","v":"1c28252b3e","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/standing-calf-raise/frame-1.svg","up":{"title":"0282-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0282-tension.svg"}},{"file":"ma_waden_st/2.svg","v":"3f26d26d8e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/standing-calf-raise/frame-2.svg"},{"file":"ma_waden_st/3.svg","v":"39aa8a7475","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/standing-calf-raise/frame-3.svg"}]},"ma_waden_si":{"src":"wg","title":"Seated Calf Raise","frames":[{"file":"ma_waden_si/1.svg","v":"aa9d4bd0e5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-calf-raise/frame-1.svg","up":{"title":"0279-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0279-tension.svg"}},{"file":"ma_waden_si/2.svg","v":"447d5ef71b","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-calf-raise/frame-2.svg"},{"file":"ma_waden_si/3.svg","v":"d7e71c6084","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-calf-raise/frame-3.svg"}]},"ma_mp_kb":{"src":"wg","title":"Smith Machine Squat","frames":[{"file":"ma_mp_kb/1.svg","v":"2a13c18b45","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/smith-machine-squat/frame-1.svg","up":{"title":"0124-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0124-tension.svg"}},{"file":"ma_mp_kb/2.svg","v":"8339ed9f13","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/smith-machine-squat/frame-2.svg"},{"file":"ma_mp_kb/3.svg","v":"bc79d62209","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/smith-machine-squat/frame-3.svg"}]},"ma_mp_bank":{"src":"wg","title":"Smith Machine Bench Press","frames":[{"file":"ma_mp_bank/1.svg","v":"bd83d5ae5f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/smith-machine-bench-press/frame-1.svg","up":{"title":"0078-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0078-tension.svg"}},{"file":"ma_mp_bank/2.svg","v":"3b8f3ead86","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/smith-machine-bench-press/frame-2.svg"},{"file":"ma_mp_bank/3.svg","v":"26830e7208","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/smith-machine-bench-press/frame-3.svg"}]},"ma_dips":{"src":"wg","title":"Assisted Dip","frames":[{"file":"ma_dips/1.svg","v":"17c9786df1","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-dip/frame-1.svg","up":{"title":"0171-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0171-tension.svg"}},{"file":"ma_dips/2.svg","v":"086ec9412a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-dip/frame-2.svg"},{"file":"ma_dips/3.svg","v":"648b3e0447","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-dip/frame-3.svg"}]},"eg_dips":{"src":"wg","title":"Dip","frames":[{"file":"eg_dips/1.svg","v":"695d983c90","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dip/frame-1.svg","up":{"title":"0172-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0172-tension.svg"}},{"file":"eg_dips/2.svg","v":"17ea7bf130","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dip/frame-2.svg"},{"file":"eg_dips/3.svg","v":"0c8137c678","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dip/frame-3.svg"}]},"eg_bankdips":{"src":"wg","title":"Chair Dip","frames":[{"file":"eg_bankdips/1.svg","v":"61c9f2da9e","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chair-dip/frame-1.svg"},{"file":"eg_bankdips/2.svg","v":"331ad924f1","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chair-dip/frame-2.svg"},{"file":"eg_bankdips/3.svg","v":"4ca98c8a8a","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chair-dip/frame-3.svg"}]},"eg_klimmzug":{"src":"wg","title":"Chin-up","frames":[{"file":"eg_klimmzug/1.svg","v":"7d5a020a67","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chin-up/frame-1.svg","up":{"title":"0090-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0090-tension.svg"}},{"file":"eg_klimmzug/2.svg","v":"4d20c723b2","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chin-up/frame-2.svg"}]},"eg_liegestuetz":{"src":"wg","title":"Push-up","frames":[{"file":"eg_liegestuetz/1.svg","v":"546eddf654","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/push-up/frame-1.svg","up":{"title":"0077-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0077-tension.svg"}},{"file":"eg_liegestuetz/2.svg","v":"0543d6dd18","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/push-up/frame-2.svg"},{"file":"eg_liegestuetz/3.svg","v":"650eba5663","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/push-up/frame-3.svg"}]},"eg_rudern":{"src":"wg","title":"Inverted Row","frames":[{"file":"eg_rudern/1.svg","v":"ff7fcbe36f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/inverted-row/frame-1.svg","up":{"title":"0086-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0086-tension.svg"}},{"file":"eg_rudern/2.svg","v":"035c715b17","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/inverted-row/frame-2.svg"},{"file":"eg_rudern/3.svg","v":"095cf5a37b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/inverted-row/frame-3.svg"}]},"eg_beinheben":{"src":"wg","title":"Hanging Knee Raise","frames":[{"file":"eg_beinheben/1.svg","v":"1a215c1ff1","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hanging-knee-raise/frame-1.svg"},{"file":"eg_beinheben/2.svg","v":"f1127d21cf","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hanging-knee-raise/frame-2.svg"},{"file":"eg_beinheben/3.svg","v":"9f78f0006a","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hanging-knee-raise/frame-3.svg"}]},"eg_crunch":{"src":"wg","title":"Weighted Crunch","frames":[{"file":"eg_crunch/1.svg","v":"8569831c59","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/weighted-crunch/frame-1.svg"},{"file":"eg_crunch/2.svg","v":"1567c351b9","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/weighted-crunch/frame-2.svg"},{"file":"eg_crunch/3.svg","v":"750412e437","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/weighted-crunch/frame-3.svg"}]},"eg_seitstuetz":{"src":"wg","title":"Side Plank","frames":[{"file":"eg_seitstuetz/1.svg","v":"c42a2f47d8","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/side-plank/frame-1.svg","up":{"title":"0113-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0113-tension.svg"}},{"file":"eg_seitstuetz/2.svg","v":"3de8f14441","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/side-plank/frame-2.svg"},{"file":"eg_seitstuetz/3.svg","v":"e0a669f61b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/side-plank/frame-3.svg"}]},"eg_twist":{"src":"wg","title":"Russian Twist","frames":[{"file":"eg_twist/1.svg","v":"8e2b80a2bd","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist/frame-1.svg"},{"file":"eg_twist/2.svg","v":"3bf62b5622","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist/frame-2.svg"},{"file":"eg_twist/3.svg","v":"aa544cbf61","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist/frame-3.svg"}]},"eg_ausfall_v":{"src":"wg","title":"Forward Lunge","frames":[{"file":"eg_ausfall_v/1.svg","v":"e589d122a1","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/forward-lunge/frame-1.svg"},{"file":"eg_ausfall_v/2.svg","v":"0358ba407d","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/forward-lunge/frame-2.svg"},{"file":"eg_ausfall_v/3.svg","v":"71aae952bf","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/forward-lunge/frame-3.svg"}]},"eg_bulgar":{"src":"wg","title":"Bulgarian Split Squat","frames":[{"file":"eg_bulgar/1.svg","v":"85294c517d","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bulgarian-split-squat/frame-1.svg"},{"file":"eg_bulgar/2.svg","v":"0b38a47d41","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bulgarian-split-squat/frame-2.svg"},{"file":"eg_bulgar/3.svg","v":"791bae406b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bulgarian-split-squat/frame-3.svg"}]},"eg_stepup":{"src":"wg","title":"Step-Up","frames":[{"file":"eg_stepup/1.svg","v":"bb6237a53a","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/step-up/frame-1.svg","up":{"title":"0137-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0137-tension.svg"}},{"file":"eg_stepup/2.svg","v":"a7ab8a25bf","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/step-up/frame-2.svg"},{"file":"eg_stepup/3.svg","v":"720166d68d","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/step-up/frame-3.svg"}]},"eg_waden1":{"src":"wg","title":"Single-Leg Calf Raise","frames":[{"file":"eg_waden1/1.svg","v":"c3cd78675f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-calf-raise/frame-1.svg"},{"file":"eg_waden1/2.svg","v":"4112645dfb","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-calf-raise/frame-2.svg"},{"file":"eg_waden1/3.svg","v":"216db9d650","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-calf-raise/frame-3.svg"}]},"eg_kniebeuge":{"src":"wg","title":"Bodyweight Squat","frames":[{"file":"eg_kniebeuge/1.svg","v":"19d50f77e0","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bodyweight-squat/frame-1.svg"},{"file":"eg_kniebeuge/2.svg","v":"5a1598c78a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bodyweight-squat/frame-2.svg"},{"file":"eg_kniebeuge/3.svg","v":"9fb52cea47","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bodyweight-squat/frame-3.svg"}]},"eg_ausfall_r":{"src":"wg","title":"Reverse Lunge","frames":[{"file":"eg_ausfall_r/1.svg","v":"6887792df6","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/reverse-lunge/frame-1.svg","up":{"title":"0129-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0129-tension.svg"}},{"file":"eg_ausfall_r/2.svg","v":"d6e78daf73","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/reverse-lunge/frame-2.svg"},{"file":"eg_ausfall_r/3.svg","v":"114b9fe8d5","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/reverse-lunge/frame-3.svg"}]},"eg_ausfall_s":{"src":"wg","title":"Lateral Lunge","frames":[{"file":"eg_ausfall_s/1.svg","v":"b454340c11","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-lunge/frame-1.svg"},{"file":"eg_ausfall_s/2.svg","v":"8ec45addf3","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-lunge/frame-2.svg"},{"file":"eg_ausfall_s/3.svg","v":"a9b2ea23a4","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-lunge/frame-3.svg"}]},"eg_wandsitz":{"src":"wg","title":"Wall Sit","frames":[{"file":"eg_wandsitz/1.svg","v":"87a3e30e53","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-sit/frame-1.svg"},{"file":"eg_wandsitz/2.svg","v":"d596946f46","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-sit/frame-2.svg"},{"file":"eg_wandsitz/3.svg","v":"da6e227c09","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-sit/frame-3.svg"}]},"eg_bridge1":{"src":"wg","title":"Single-Leg Glute Bridge","frames":[{"file":"eg_bridge1/1.svg","v":"037d7672e4","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-glute-bridge/frame-1.svg"},{"file":"eg_bridge1/2.svg","v":"abb3ed0885","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-glute-bridge/frame-2.svg"},{"file":"eg_bridge1/3.svg","v":"0557edee51","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-glute-bridge/frame-3.svg"}]},"eg_rdl1":{"src":"wg","title":"Single-Leg Romanian Deadlift","frames":[{"file":"eg_rdl1/1.svg","v":"4ee3fa91ca","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-romanian-deadlift/frame-1.svg"},{"file":"eg_rdl1/2.svg","v":"ce6fdd4d3b","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-romanian-deadlift/frame-2.svg"},{"file":"eg_rdl1/3.svg","v":"c47b872701","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-romanian-deadlift/frame-3.svg"}]},"eg_nordic":{"src":"wg","title":"Nordic Hamstring Curl","frames":[{"file":"eg_nordic/1.svg","v":"22be083cb3","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/nordic-hamstring-curl/frame-1.svg"},{"file":"eg_nordic/2.svg","v":"9aaca19079","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/nordic-hamstring-curl/frame-2.svg"},{"file":"eg_nordic/3.svg","v":"15f8b3a460","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/nordic-hamstring-curl/frame-3.svg"}]},"eg_ls_knie":{"src":"wg","title":"Knee Push-up","frames":[{"file":"eg_ls_knie/1.svg","v":"5b8a15633b","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/knee-push-up/frame-1.svg"},{"file":"eg_ls_knie/2.svg","v":"d4ed48007b","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/knee-push-up/frame-2.svg"},{"file":"eg_ls_knie/3.svg","v":"618677c243","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/knee-push-up/frame-3.svg"}]},"eg_ls_ab":{"src":"wg","title":"Decline Push-up","frames":[{"file":"eg_ls_ab/1.svg","v":"63f0a75df0","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/decline-push-up/frame-1.svg"},{"file":"eg_ls_ab/2.svg","v":"5bc253d1a6","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/decline-push-up/frame-2.svg"},{"file":"eg_ls_ab/3.svg","v":"3b750ac07e","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/decline-push-up/frame-3.svg"}]},"eg_pike":{"src":"wg","title":"Pike Push-up","frames":[{"file":"eg_pike/1.svg","v":"a4881c938e","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pike-push-up/frame-1.svg"},{"file":"eg_pike/2.svg","v":"ecf618674f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pike-push-up/frame-2.svg"},{"file":"eg_pike/3.svg","v":"d1dd15b4b9","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pike-push-up/frame-3.svg"}]},"eg_klimm_neg":{"src":"wg","title":"Negative Pull-up","frames":[{"file":"eg_klimm_neg/1.svg","v":"b3ad0c08b7","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/negative-pull-up/frame-3.svg"},{"file":"eg_klimm_neg/2.svg","v":"fddbdc459b","label":"Bild 2 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/negative-pull-up/frame-1.svg"}]},"eg_hollow":{"src":"wg","title":"Hollow Body Hold","frames":[{"file":"eg_hollow/1.svg","v":"458230ec46","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hollow-body-hold/frame-2.svg"},{"file":"eg_hollow/2.svg","v":"2108c6e1f0","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hollow-body-hold/frame-3.svg"}]},"eg_radcrunch":{"src":"wg","title":"Bicycle Crunch","frames":[{"file":"eg_radcrunch/1.svg","v":"653249c402","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicycle-crunch/frame-1.svg","up":{"title":"0284-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0284-tension.svg"}},{"file":"eg_radcrunch/2.svg","v":"cd3cbd8583","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicycle-crunch/frame-2.svg"},{"file":"eg_radcrunch/3.svg","v":"f388a30b8e","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bicycle-crunch/frame-3.svg"}]},"eg_mountain":{"src":"wg","title":"Mountain Climber","frames":[{"file":"eg_mountain/1.svg","v":"4564ed0622","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/mountain-climber/frame-1.svg"},{"file":"eg_mountain/2.svg","v":"6423683e46","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/mountain-climber/frame-2.svg"},{"file":"eg_mountain/3.svg","v":"d1b7c568fd","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/mountain-climber/frame-3.svg"}]},"eg_burpee":{"src":"wg","title":"Burpee","frames":[{"file":"eg_burpee/1.svg","v":"c0ea981a9d","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/burpee/frame-2.svg"},{"file":"eg_burpee/2.svg","v":"fec3c9a2e6","label":"Bild 2 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/burpee/frame-1.svg"}]},"eg_hampelmann":{"src":"wg","title":"Jumping Jack","frames":[{"file":"eg_hampelmann/1.svg","v":"a266d41cbe","label":"Bild 1 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jumping-jack/frame-3.svg"},{"file":"eg_hampelmann/2.svg","v":"85249b465a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jumping-jack/frame-2.svg"},{"file":"eg_hampelmann/3.svg","v":"a543130308","label":"Bild 3 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jumping-jack/frame-1.svg"}]},"kt_swing":{"src":"wg","title":"Kettlebell Swing","frames":[{"file":"kt_swing/1.svg","v":"87db2d0d4b","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kettlebell-swing/frame-3.svg"},{"file":"kt_swing/2.svg","v":"1414c4ed8e","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kettlebell-swing/frame-2.svg"}]},"ba_fp":{"src":"wg","title":"Banded Face Pull","frames":[{"file":"ba_fp/1.svg","v":"addf246702","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-face-pull/frame-3.svg"},{"file":"ba_fp/2.svg","v":"baed9a90f0","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-face-pull/frame-2.svg"}]},"ba_rudern":{"src":"wg","title":"Banded Row","frames":[{"file":"ba_rudern/1.svg","v":"5676900c15","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-row/frame-1.svg"},{"file":"ba_rudern/2.svg","v":"50516d2e21","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-row/frame-2.svg"},{"file":"ba_rudern/3.svg","v":"2088760117","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-row/frame-3.svg"}]},"ba_latzug":{"src":"wg","title":"Banded Lat Pulldown","frames":[{"file":"ba_latzug/1.svg","v":"57e7511961","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lat-pulldown/frame-1.svg"},{"file":"ba_latzug/2.svg","v":"e7dd24d638","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lat-pulldown/frame-2.svg"},{"file":"ba_latzug/3.svg","v":"d233719301","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lat-pulldown/frame-3.svg"}]},"ba_pallof":{"src":"wg","title":"Banded Pallof Press","frames":[{"file":"ba_pallof/1.svg","v":"48a21627d4","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-pallof-press/frame-1.svg"},{"file":"ba_pallof/2.svg","v":"9ea33c5f35","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-pallof-press/frame-2.svg"},{"file":"ba_pallof/3.svg","v":"409e07e6b4","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-pallof-press/frame-3.svg"}]},"ba_curl":{"src":"ek","title":"Quick Alternating Biceps Curls with Band","frames":[{"file":"ba_curl/1.svg","v":"8c7e0c829d","label":"Ausgangsstellung","frame":"0261-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0261-relaxation.svg"},{"file":"ba_curl/2.svg","v":"de4b7115a8","label":"Endstellung","frame":"0261-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0261-tension.svg"}]},"ba_monster":{"src":"wg","title":"Banded Lateral Walk","frames":[{"file":"ba_monster/1.svg","v":"6d8e02d619","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lateral-walk/frame-1.svg"},{"file":"ba_monster/2.svg","v":"e80d31e311","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lateral-walk/frame-2.svg"},{"file":"ba_monster/3.svg","v":"874dd5e9cf","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lateral-walk/frame-3.svg"}]}};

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
	"ba_ar": {
		"dir": "ar",
		"fit": "ähnlich",
		"note": "Abgebildet mit Kurzhantel statt mit Band."
	},
	"pa": {
		"dir": "pa",
		"fit": "ähnlich",
		"note": "Abgebildet mit Band statt am Kabelzug."
	},
	"ba_pa": {
		"dir": "pa",
		"fit": "genau"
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
	"ba_trizeps": {
		"dir": "tr",
		"fit": "ähnlich",
		"note": "Abgebildet am Kabelzug mit Seil statt mit Band."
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
	"sz_scott": {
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
	},
	"lh_bank": {
		"dir": "lh_bank",
		"fit": "genau"
	},
	"lh_schraeg": {
		"dir": "lh_schraeg",
		"fit": "genau"
	},
	"lh_eng": {
		"dir": "lh_eng",
		"fit": "genau"
	},
	"lh_kniebeuge": {
		"dir": "lh_kniebeuge",
		"fit": "genau"
	},
	"lh_front": {
		"dir": "lh_front",
		"fit": "genau",
		"note": "Abgebildet mit Kreuzgriff (Arme vor der Brust gekreuzt)."
	},
	"lh_kreuz": {
		"dir": "lh_kreuz",
		"fit": "genau"
	},
	"lh_rdl": {
		"dir": "lh_rdl",
		"fit": "genau",
		"note": "Im letzten Bild geht die Stange tiefer als nötig – bis knapp unter die Knie reicht."
	},
	"lh_goodm": {
		"dir": "lh_goodm",
		"fit": "genau"
	},
	"lh_rudern": {
		"dir": "lh_rudern",
		"fit": "genau"
	},
	"lh_schulter": {
		"dir": "lh_schulter",
		"fit": "genau"
	},
	"lh_curl": {
		"dir": "lh_curl",
		"fit": "genau"
	},
	"lh_hipthrust": {
		"dir": "lh_hipthrust",
		"fit": "genau"
	},
	"lh_ausfall": {
		"dir": "lh_ausfall",
		"fit": "genau"
	},
	"lh_landmine": {
		"dir": "lh_landmine",
		"fit": "genau"
	},
	"sz_curl": {
		"dir": "sz_curl",
		"fit": "genau"
	},
	"sz_french": {
		"dir": "sz_french",
		"fit": "genau"
	},
	"kh_bank": {
		"dir": "kh_bank",
		"fit": "genau"
	},
	"kh_schraeg": {
		"dir": "kh_schraeg",
		"fit": "genau"
	},
	"kh_fly": {
		"dir": "kh_fly",
		"fit": "genau"
	},
	"kh_schulter": {
		"dir": "kh_schulter",
		"fit": "genau"
	},
	"kh_seit": {
		"dir": "kh_seit",
		"fit": "genau",
		"note": "Nur die Ausgangsstellung: gehoben wird nur bis knapp unter Schulterhöhe."
	},
	"kh_front": {
		"dir": "kh_front",
		"fit": "genau"
	},
	"kh_revfly": {
		"dir": "kh_revfly",
		"fit": "genau"
	},
	"kh_rudern_sb": {
		"dir": "kh_rudern_sb",
		"fit": "genau"
	},
	"kh_hammer": {
		"dir": "kh_hammer",
		"fit": "genau"
	},
	"kh_konz": {
		"dir": "kh_konz",
		"fit": "genau"
	},
	"kh_kickback": {
		"dir": "kh_kickback",
		"fit": "genau"
	},
	"kh_trizeps_ok": {
		"dir": "kh_trizeps_ok",
		"fit": "genau"
	},
	"kh_rdl": {
		"dir": "kh_rdl",
		"fit": "genau"
	},
	"kh_shrug": {
		"dir": "kh_shrug",
		"fit": "genau"
	},
	"kh_farmer": {
		"dir": "kh_farmer",
		"fit": "genau"
	},
	"kh_boden": {
		"dir": "kh_boden",
		"fit": "ähnlich",
		"note": "Abgebildet einarmig mit Langhantel statt mit zwei Kurzhanteln."
	},
	"kb_crossover": {
		"dir": "kb_crossover",
		"fit": "ähnlich",
		"note": "Abgebildet mit den Rollen oben statt auf Schulterhöhe."
	},
	"kb_seit": {
		"dir": "kb_seit",
		"fit": "ähnlich",
		"note": "Abgebildet beidarmig; einarmig genauso, nur bis knapp unter Schulterhöhe."
	},
	"ba_seit": {
		"dir": "kb_seit",
		"fit": "ähnlich",
		"note": "Abgebildet am Kabelzug; mit dem Band unter den Füßen genauso, nur bis knapp unter Schulterhöhe."
	},
	"kb_armzug": {
		"dir": "kb_armzug",
		"fit": "genau"
	},
	"kb_crunch": {
		"dir": "kb_crunch",
		"fit": "genau"
	},
	"kb_kickback": {
		"dir": "kb_kickback",
		"fit": "genau"
	},
	"ma_butterfly": {
		"dir": "ma_butterfly",
		"fit": "genau"
	},
	"ma_schulter": {
		"dir": "ma_schulter",
		"fit": "genau"
	},
	"ma_hack": {
		"dir": "ma_hack",
		"fit": "genau"
	},
	"ma_beinb_l": {
		"dir": "ma_beinb_l",
		"fit": "genau"
	},
	"ma_abd": {
		"dir": "ma_abd",
		"fit": "genau"
	},
	"ma_waden_st": {
		"dir": "ma_waden_st",
		"fit": "genau"
	},
	"ma_waden_si": {
		"dir": "ma_waden_si",
		"fit": "genau"
	},
	"ma_mp_kb": {
		"dir": "ma_mp_kb",
		"fit": "genau"
	},
	"ma_mp_bank": {
		"dir": "ma_mp_bank",
		"fit": "genau"
	},
	"ma_dips": {
		"dir": "ma_dips",
		"fit": "genau"
	},
	"eg_dips": {
		"dir": "eg_dips",
		"fit": "genau"
	},
	"eg_bankdips": {
		"dir": "eg_bankdips",
		"fit": "ähnlich",
		"note": "Abgebildet mit gestreckten Beinen; mit angewinkelten Beinen ist es leichter."
	},
	"eg_klimmzug": {
		"dir": "eg_klimmzug",
		"fit": "genau"
	},
	"eg_liegestuetz": {
		"dir": "eg_liegestuetz",
		"fit": "genau"
	},
	"eg_rudern": {
		"dir": "eg_rudern",
		"fit": "genau"
	},
	"eg_tischrudern": {
		"dir": "eg_rudern",
		"fit": "ähnlich",
		"note": "Abgebildet an einer Stange; unter dem Tisch greifst du die Tischkante."
	},
	"eg_beinheben": {
		"dir": "eg_beinheben",
		"fit": "genau"
	},
	"eg_crunch": {
		"dir": "eg_crunch",
		"fit": "ähnlich",
		"note": "Abgebildet mit Gewichtsscheibe; ohne Gewicht die Hände vor der Brust oder an den Schläfen."
	},
	"eg_seitstuetz": {
		"dir": "eg_seitstuetz",
		"fit": "genau"
	},
	"eg_twist": {
		"dir": "eg_twist",
		"fit": "genau"
	},
	"eg_ausfall_v": {
		"dir": "eg_ausfall_v",
		"fit": "genau"
	},
	"eg_bulgar": {
		"dir": "eg_bulgar",
		"fit": "genau"
	},
	"eg_stepup": {
		"dir": "eg_stepup",
		"fit": "genau"
	},
	"eg_waden1": {
		"dir": "eg_waden1",
		"fit": "ähnlich",
		"note": "Abgebildet am Boden; auf einer Stufe sinkt die Ferse tiefer."
	},
	"eg_kniebeuge": {
		"dir": "eg_kniebeuge",
		"fit": "genau"
	},
	"eg_ausfall_r": {
		"dir": "eg_ausfall_r",
		"fit": "genau"
	},
	"eg_ausfall_s": {
		"dir": "eg_ausfall_s",
		"fit": "genau"
	},
	"eg_wandsitz": {
		"dir": "eg_wandsitz",
		"fit": "genau"
	},
	"eg_bridge1": {
		"dir": "eg_bridge1",
		"fit": "genau"
	},
	"eg_rdl1": {
		"dir": "eg_rdl1",
		"fit": "genau"
	},
	"eg_nordic": {
		"dir": "eg_nordic",
		"fit": "genau"
	},
	"eg_ls_knie": {
		"dir": "eg_ls_knie",
		"fit": "genau"
	},
	"eg_ls_ab": {
		"dir": "eg_ls_ab",
		"fit": "genau"
	},
	"eg_pike": {
		"dir": "eg_pike",
		"fit": "genau"
	},
	"eg_klimm_neg": {
		"dir": "eg_klimm_neg",
		"fit": "genau"
	},
	"eg_hollow": {
		"dir": "eg_hollow",
		"fit": "genau"
	},
	"eg_radcrunch": {
		"dir": "eg_radcrunch",
		"fit": "ähnlich",
		"note": "Abgebildet mit verschränkten Händen hinter dem Kopf; besser die Hände an die Schläfen legen."
	},
	"eg_mountain": {
		"dir": "eg_mountain",
		"fit": "genau"
	},
	"eg_burpee": {
		"dir": "eg_burpee",
		"fit": "genau"
	},
	"eg_hampelmann": {
		"dir": "eg_hampelmann",
		"fit": "genau"
	},
	"kt_swing": {
		"dir": "kt_swing",
		"fit": "genau"
	},
	"ba_fp": {
		"dir": "ba_fp",
		"fit": "genau"
	},
	"ba_rudern": {
		"dir": "ba_rudern",
		"fit": "genau"
	},
	"ba_latzug": {
		"dir": "ba_latzug",
		"fit": "ähnlich",
		"note": "Abgebildet sitzend statt kniend."
	},
	"ba_pallof": {
		"dir": "ba_pallof",
		"fit": "genau"
	},
	"ba_curl": {
		"dir": "ba_curl",
		"fit": "genau"
	},
	"ba_monster": {
		"dir": "ba_monster",
		"fit": "genau"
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

export const MEDIA_GAPS = ["br","bpk","rsm","dh_bb","dh_ge","rf","ma_bauch","eg_trizeps","eg_superman","kt_getup","ba_druck"];
