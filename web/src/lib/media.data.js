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
	},
	"valo": {
		"name": "Valo",
		"author": "Valo",
		"local": true,
		"repo": "/media/LICENSES.md",
		"license": "CC BY-SA 4.0",
		"licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
		"changes": "Gegen Hilfetext und Fehlerliste geprüft, vektorisiert, Linien an die Strichstärke der übrigen Bilder angeglichen, gemeinsamer Ausschnitt je Bildfolge, Linien in der Textfarbe der App (currentColor).",
		"licenseFiles": [],
		"upstream": {
			"name": "Stilvorlage",
			"author": "Everkinetic (Greg Priday), CC BY-SA 3.0/4.0",
			"license": "CC BY-SA 4.0",
			"licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0/",
			"changes": "Mit KI erzeugt (Nano Banana 3 über Higgsfield). Everkinetic-Zeichnungen dienten als Bezugsbilder für den Zeichenstil, die Übung ist neu gezeichnet; vorsorglich wie die Vorlagen unter CC BY-SA 4.0."
		}
	}
};

export const MEDIA_ITEMS = {"cardio-rad":{"src":"wg","title":"Cycling","frames":[{"file":"cardio-rad/1.svg","v":"fd3539a1c1","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-1.svg"},{"file":"cardio-rad/2.svg","v":"008bd7b4b3","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cycling/frame-2.svg"}]},"cardio-crosstrainer":{"src":"wg","title":"Elliptical","frames":[{"file":"cardio-crosstrainer/1.svg","v":"be0ce06921","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-1.svg"},{"file":"cardio-crosstrainer/2.svg","v":"649baa0a9f","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/elliptical/frame-3.svg"}]},"cardio-laufband-gehen":{"src":"wg","title":"Walking","frames":[{"file":"cardio-laufband-gehen/1.svg","v":"00425bdca3","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-1.svg"},{"file":"cardio-laufband-gehen/2.svg","v":"83545d504a","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/walking/frame-2.svg"}]},"cardio-laufband-laufen":{"src":"wg","title":"Running","frames":[{"file":"cardio-laufband-laufen/1.svg","v":"753a0ffed0","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-1.svg"},{"file":"cardio-laufband-laufen/2.svg","v":"e3c5f05025","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-2.svg"},{"file":"cardio-laufband-laufen/3.svg","v":"2830b273eb","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/running/frame-3.svg"}]},"cardio-rudern":{"src":"wg","title":"Rowing","frames":[{"file":"cardio-rudern/1.svg","v":"18c7198317","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-1.svg"},{"file":"cardio-rudern/2.svg","v":"48aba4a90a","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/rowing/frame-3.svg"}]},"cardio-stepper":{"src":"wg","title":"Stair Climber","frames":[{"file":"cardio-stepper/1.svg","v":"1a78544847","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-1.svg"},{"file":"cardio-stepper/2.svg","v":"85006f7887","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-2.svg"},{"file":"cardio-stepper/3.svg","v":"b49d2d7fb5","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/stair-climber/frame-3.svg"}]},"ar":{"src":"oea","title":"Dumbbell External Rotation","ai":true,"frames":[{"file":"ar/1.svg","v":"a4ebf172a3","label":"Einzelbild","frame":"dumbbell-external-rotation","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/dumbbell-external-rotation.svg"}]},"pa":{"src":"wg","title":"Band Pull-Apart","frames":[{"file":"pa/1.svg","v":"909dd2b244","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-1.svg"},{"file":"pa/2.svg","v":"0c2d257d86","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/band-pull-apart/frame-3.svg"}]},"fp":{"src":"wg","title":"Face Pull","frames":[{"file":"fp/1.svg","v":"e1642174b2","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull/frame-2.svg"},{"file":"fp/2.svg","v":"fe12f40854","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/face-pull/frame-3.svg"}]},"bp":{"src":"ek","title":"Leg Press","frames":[{"file":"bp/1.svg","v":"eb56b07a5f","label":"Ausgangsstellung","frame":"0127-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0127-relaxation.svg"},{"file":"bp/2.svg","v":"8ca186c5d2","label":"Endstellung","frame":"0127-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0127-tension.svg"}]},"lz":{"src":"wg","title":"Close-Grip Lat Pulldown","frames":[{"file":"lz/1.svg","v":"379e20cc72","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-lat-pulldown/frame-1.svg","up":{"title":"0096-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0096-tension.svg"}},{"file":"lz/2.svg","v":"4f44c28f4d","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/close-grip-lat-pulldown/frame-2.svg"}]},"ru":{"src":"ek","title":"Seated Cable Rows","frames":[{"file":"ru/1.svg","v":"f07b0faa68","label":"Ausgangsstellung","frame":"0025-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0025-relaxation.svg"},{"file":"ru/2.svg","v":"41eee483c6","label":"Endstellung","frame":"0025-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0025-tension.svg"}]},"bi":{"src":"ek","title":"Standing Biceps Curl with Cable","frames":[{"file":"bi/1.svg","v":"2631dbc4bb","label":"Ausgangsstellung","frame":"0212-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0212-relaxation.svg"},{"file":"bi/2.svg","v":"44e4928863","label":"Endstellung","frame":"0212-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0212-tension.svg"}]},"tr":{"src":"ek","title":"Triceps Pushdown: Cable (Rope)","frames":[{"file":"tr/1.svg","v":"406a4120c5","label":"Ausgangsstellung","frame":"0206-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0206-relaxation.svg"},{"file":"tr/2.svg","v":"1e15c3c76b","label":"Endstellung","frame":"0206-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0206-tension.svg"}]},"hy":{"src":"ek","title":"Hyperextensions","frames":[{"file":"hy/1.svg","v":"e77e10dd0e","label":"Ausgangsstellung","frame":"0103-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0103-relaxation.svg"},{"file":"hy/2.svg","v":"8ff668d49c","label":"Endstellung","frame":"0103-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0103-tension.svg"}]},"z2":{"src":"wg","title":"Treadmill Incline Walk","frames":[{"file":"z2/1.svg","v":"ba7367d7eb","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-1.svg"},{"file":"z2/2.svg","v":"a9b180ab92","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-2.svg"},{"file":"z2/3.svg","v":"b60cfae45c","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/treadmill-incline-walk/frame-3.svg"}]},"gs":{"src":"wg","title":"Goblet Squat","frames":[{"file":"gs/1.svg","v":"b4d24526ec","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-1.svg"},{"file":"gs/2.svg","v":"d4c2228250","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-2.svg"},{"file":"gs/3.svg","v":"22089a7b5b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/goblet-squat/frame-3.svg"}]},"bst":{"src":"ek","title":"Leg Extensions","frames":[{"file":"bst/1.svg","v":"3123fb6d54","label":"Ausgangsstellung","frame":"0142-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0142-relaxation.svg"},{"file":"bst/2.svg","v":"7b98c707da","label":"Endstellung","frame":"0142-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0142-tension.svg"}]},"kz":{"src":"wg","title":"Assisted Pull-up","frames":[{"file":"kz/1.svg","v":"d70a3eebaf","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-pull-up/frame-1.svg"},{"file":"kz/2.svg","v":"6492b6af4f","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/assisted-pull-up/frame-2.svg"}]},"lse":{"src":"wg","title":"Incline Push-up","frames":[{"file":"lse/1.svg","v":"7d29f6515e","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-1.svg"},{"file":"lse/2.svg","v":"8ae448411f","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/incline-push-up/frame-2.svg"}]},"rmb":{"src":"wg","title":"Machine Row","frames":[{"file":"rmb/1.svg","v":"8647ea9a0f","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-2.svg"},{"file":"rmb/2.svg","v":"27922092ea","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-row/frame-3.svg"}]},"kr":{"src":"wg","title":"One-Arm Dumbbell Row","frames":[{"file":"kr/1.svg","v":"d85b6c41c2","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-2.svg"},{"file":"kr/2.svg","v":"b3a35bbd33","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/one-arm-dumbbell-row/frame-3.svg"}]},"bim":{"src":"ek","title":"Preacher Curl: Machine","frames":[{"file":"bim/1.svg","v":"7555283179","label":"Ausgangsstellung","frame":"0236-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0236-relaxation.svg"},{"file":"bim/2.svg","v":"a95070277d","label":"Endstellung","frame":"0236-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0236-tension.svg"}]},"kc":{"src":"ek","title":"Biceps Curl: Dumbbell","frames":[{"file":"kc/1.svg","v":"b0d06b9be6","label":"Ausgangsstellung","frame":"0224-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0224-relaxation.svg"},{"file":"kc/2.svg","v":"ab95840599","label":"Endstellung","frame":"0224-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0224-tension.svg"}]},"tpe":{"src":"ek","title":"One Arm Tricep Extension with Cable","frames":[{"file":"tpe/1.svg","v":"60e808738f","label":"Ausgangsstellung","frame":"0166-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0166-relaxation.svg"},{"file":"tpe/2.svg","v":"46d15d8fbe","label":"Endstellung","frame":"0166-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0166-tension.svg"}]},"trm":{"src":"ek","title":"Triceps Extension: Machine","frames":[{"file":"trm/1.svg","v":"59a0ab3b0a","label":"Ausgangsstellung","frame":"0210-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0210-relaxation.svg"},{"file":"trm/2.svg","v":"736badd289","label":"Endstellung","frame":"0210-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0210-tension.svg"}]},"bd":{"src":"wg","title":"Bird Dog","frames":[{"file":"bd/1.svg","v":"649583e3c0","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-1.svg"},{"file":"bd/2.svg","v":"5b85f63646","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bird-dog/frame-3.svg"}]},"plk":{"src":"wg","title":"Plank","frames":[{"file":"plk/1.svg","v":"c59c019de3","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-1.svg"},{"file":"plk/2.svg","v":"5a857c18bf","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-2.svg"},{"file":"plk/3.svg","v":"5bbad7cf75","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/plank/frame-3.svg"}]},"dh_hb":{"src":"wg","title":"Kneeling Hip Flexor Stretch","frames":[{"file":"dh_hb/1.svg","v":"9576146dfd","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-1.svg"},{"file":"dh_hb/2.svg","v":"43a5a67718","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-2.svg"},{"file":"dh_hb/3.svg","v":"1c8f87fe33","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kneeling-hip-flexor-stretch/frame-3.svg"}]},"dh_wa":{"src":"wg","title":"Wall Calf Stretch","frames":[{"file":"dh_wa/1.svg","v":"2e73abed12","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-2.svg"},{"file":"dh_wa/2.svg","v":"1037042d1d","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-calf-stretch/frame-3.svg"}]},"bbm":{"src":"ek","title":"Seated Leg Curl","frames":[{"file":"bbm/1.svg","v":"c2abc9761a","label":"Ausgangsstellung","frame":"0119-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0119-relaxation.svg"},{"file":"bbm/2.svg","v":"ad580f6599","label":"Endstellung","frame":"0119-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0119-tension.svg"}]},"wh":{"src":"ek","title":"Calves Press on Leg Machine","frames":[{"file":"wh/1.svg","v":"072f83dc10","label":"Ausgangsstellung","frame":"0273-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0273-relaxation.svg"},{"file":"wh/2.svg","v":"74c53d0340","label":"Endstellung","frame":"0273-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0273-tension.svg"}]},"gb":{"src":"wg","title":"Glute Bridge","frames":[{"file":"gb/1.svg","v":"75ebb57877","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-1.svg","up":{"title":"0109-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0109-tension.svg"}},{"file":"gb/2.svg","v":"db5f3aa028","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-2.svg"},{"file":"gb/3.svg","v":"e1536c2ceb","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/glute-bridge/frame-3.svg"}]},"ssk":{"src":"wg","title":"Split Squat","frames":[{"file":"ssk/1.svg","v":"6234fdd973","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-1.svg"},{"file":"ssk/2.svg","v":"972f4df6eb","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/split-squat/frame-3.svg"}]},"pp":{"src":"wg","title":"Pallof Press","frames":[{"file":"pp/1.svg","v":"e23ccf82c5","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pallof-press/frame-1.svg"},{"file":"pp/2.svg","v":"204ca81526","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pallof-press/frame-3.svg"}]},"db":{"src":"wg","title":"Dead Bug","frames":[{"file":"db/1.svg","v":"9dee419863","label":"Einzelbild","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dead-bug/frame-3.svg"}]},"lh_bank":{"src":"ek","title":"Bench Press: Barbell","frames":[{"file":"lh_bank/1.svg","v":"58274ffcf8","label":"Ausgangsstellung","frame":"0042-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0042-relaxation.svg"},{"file":"lh_bank/2.svg","v":"cb6cef6155","label":"Endstellung","frame":"0042-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0042-tension.svg"}]},"lh_schraeg":{"src":"ek","title":"Bench Press: Barbell (Incline)","frames":[{"file":"lh_schraeg/1.svg","v":"3579ed01c4","label":"Ausgangsstellung","frame":"0043-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0043-relaxation.svg"},{"file":"lh_schraeg/2.svg","v":"cac1b570f4","label":"Endstellung","frame":"0043-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0043-tension.svg"}]},"lh_eng":{"src":"ek","title":"Bench Press: Barbell (Close Grip)","frames":[{"file":"lh_eng/1.svg","v":"b54194834a","label":"Ausgangsstellung","frame":"0049-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0049-relaxation.svg"},{"file":"lh_eng/2.svg","v":"fc5d2b5933","label":"Endstellung","frame":"0049-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0049-tension.svg"}]},"lh_kniebeuge":{"src":"ek","title":"Barbell Squat","frames":[{"file":"lh_kniebeuge/1.svg","v":"f856f8b59a","label":"Ausgangsstellung","frame":"0122-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0122-relaxation.svg"},{"file":"lh_kniebeuge/2.svg","v":"8572a49a44","label":"Endstellung","frame":"0122-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0122-tension.svg"}]},"lh_front":{"src":"ek","title":"Front Squat with Barbell","frames":[{"file":"lh_front/1.svg","v":"5324b29bb4","label":"Ausgangsstellung","frame":"0138-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0138-relaxation.svg"},{"file":"lh_front/2.svg","v":"376db977be","label":"Endstellung","frame":"0138-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0138-tension.svg"}]},"lh_kreuz":{"src":"wg","title":"Deadlift","frames":[{"file":"lh_kreuz/1.svg","v":"0fa8e96031","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/deadlift/frame-1.svg","up":{"title":"0099-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0099-tension.svg"}},{"file":"lh_kreuz/2.svg","v":"bb8d83bfe2","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/deadlift/frame-3.svg"}]},"lh_rdl":{"src":"ek","title":"Romanian Dead Lift","frames":[{"file":"lh_rdl/1.svg","v":"93eb5d31af","label":"Ausgangsstellung","frame":"0118-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0118-relaxation.svg"},{"file":"lh_rdl/2.svg","v":"f586499dad","label":"Endstellung","frame":"0118-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0118-tension.svg"}]},"lh_goodm":{"src":"ek","title":"Good Mornings: Barbell","frames":[{"file":"lh_goodm/1.svg","v":"bc54189dd1","label":"Ausgangsstellung","frame":"0101-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0101-relaxation.svg"},{"file":"lh_goodm/2.svg","v":"9fd9d39398","label":"Endstellung","frame":"0101-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0101-tension.svg"}]},"lh_rudern":{"src":"ek","title":"Reverse Grips Bent Over Barbell Rows","frames":[{"file":"lh_rudern/1.svg","v":"8ad039d479","label":"Ausgangsstellung","frame":"0026-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0026-relaxation.svg"},{"file":"lh_rudern/2.svg","v":"51af75c294","label":"Endstellung","frame":"0026-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0026-tension.svg"}]},"lh_schulter":{"src":"wg","title":"Overhead Press","frames":[{"file":"lh_schulter/1.svg","v":"8d26218341","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-press/frame-1.svg"},{"file":"lh_schulter/2.svg","v":"d01dd5f5bb","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/overhead-press/frame-3.svg"}]},"lh_curl":{"src":"ek","title":"Biceps Curl: Barbell","frames":[{"file":"lh_curl/1.svg","v":"c1e70698bc","label":"Ausgangsstellung","frame":"0211-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0211-relaxation.svg"},{"file":"lh_curl/2.svg","v":"812d5f367b","label":"Endstellung","frame":"0211-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0211-tension.svg"}]},"lh_hipthrust":{"src":"wg","title":"Hip Thrust","frames":[{"file":"lh_hipthrust/1.svg","v":"b762e24934","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust/frame-1.svg"},{"file":"lh_hipthrust/2.svg","v":"c2b59e5e23","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust/frame-2.svg"},{"file":"lh_hipthrust/3.svg","v":"8d88de5112","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-thrust/frame-3.svg"}]},"lh_ausfall":{"src":"ek","title":"Lunges: Barbell","frames":[{"file":"lh_ausfall/1.svg","v":"a204b87f7e","label":"Ausgangsstellung","frame":"0114-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0114-relaxation.svg"},{"file":"lh_ausfall/2.svg","v":"749802fbf5","label":"Endstellung","frame":"0114-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0114-tension.svg"}]},"lh_landmine":{"src":"wg","title":"Landmine Press","frames":[{"file":"lh_landmine/1.svg","v":"c440d7ca11","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press/frame-1.svg"},{"file":"lh_landmine/2.svg","v":"8c0bff40df","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press/frame-2.svg"},{"file":"lh_landmine/3.svg","v":"e5c1aab501","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/landmine-press/frame-3.svg"}]},"sz_curl":{"src":"ek","title":"EZ Bar Curl with Barbell","frames":[{"file":"sz_curl/1.svg","v":"744e2b1375","label":"Ausgangsstellung","frame":"0226-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0226-relaxation.svg"},{"file":"sz_curl/2.svg","v":"ca616b8adb","label":"Endstellung","frame":"0226-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0226-tension.svg"}]},"sz_french":{"src":"ek","title":"Lying Triceps Press with Barbell","frames":[{"file":"sz_french/1.svg","v":"8122237bba","label":"Ausgangsstellung","frame":"0183-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0183-relaxation.svg"},{"file":"sz_french/2.svg","v":"71c9db01a8","label":"Endstellung","frame":"0183-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0183-tension.svg"}]},"kh_bank":{"src":"ek","title":"Bench Press: Dumbbell","frames":[{"file":"kh_bank/1.svg","v":"5ada222013","label":"Ausgangsstellung","frame":"0055-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0055-relaxation.svg"},{"file":"kh_bank/2.svg","v":"2739e9f942","label":"Endstellung","frame":"0055-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0055-tension.svg"}]},"kh_schraeg":{"src":"ek","title":"Bench Press: Dumbbell (Incline)","frames":[{"file":"kh_schraeg/1.svg","v":"c3bb060a8e","label":"Ausgangsstellung","frame":"0061-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0061-relaxation.svg"},{"file":"kh_schraeg/2.svg","v":"a7c40a831d","label":"Endstellung","frame":"0061-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0061-tension.svg"}]},"kh_fly":{"src":"wg","title":"Dumbbell Fly","frames":[{"file":"kh_fly/1.svg","v":"1d0fbd7c6b","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-fly/frame-1.svg","up":{"title":"0056-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0056-tension.svg"}},{"file":"kh_fly/2.svg","v":"6540aaee00","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-fly/frame-3.svg"}]},"kh_schulter":{"src":"wg","title":"Dumbbell Seated Shoulder Press","frames":[{"file":"kh_schulter/1.svg","v":"78028f9ce6","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-dumbbell-press/frame-1.svg"},{"file":"kh_schulter/2.svg","v":"cbac9bdd48","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-dumbbell-press/frame-2.svg"}]},"kh_seit":{"src":"wg","title":"Lateral Raise","frames":[{"file":"kh_seit/1.svg","v":"53e43d2238","label":"Einzelbild","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-raise/frame-3.svg"}]},"kh_front":{"src":"ek","title":"Front Dumbbell Raise","frames":[{"file":"kh_front/1.svg","v":"cabaf4ae5a","label":"Ausgangsstellung","frame":"0033-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0033-relaxation.svg"},{"file":"kh_front/2.svg","v":"506c22e898","label":"Endstellung","frame":"0033-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0033-tension.svg"}]},"kh_revfly":{"src":"ek","title":"Bent Over Rear Deltoid Raise With Head On Bench","frames":[{"file":"kh_revfly/1.svg","v":"b974458c77","label":"Ausgangsstellung","frame":"0032-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0032-relaxation.svg"},{"file":"kh_revfly/2.svg","v":"88b11e9ed6","label":"Endstellung","frame":"0032-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0032-tension.svg"}]},"kh_rudern_sb":{"src":"oea","title":"Chest Supported Row","ai":true,"frames":[{"file":"kh_rudern_sb/1.svg","v":"03aa61f869","label":"Einzelbild","frame":"chest-supported-row","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/chest-supported-row.svg"}]},"kh_hammer":{"src":"ek","title":"Biceps Curl: Dumbbell (Hammer)","frames":[{"file":"kh_hammer/1.svg","v":"a7c72ecc69","label":"Ausgangsstellung","frame":"0227-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0227-relaxation.svg"},{"file":"kh_hammer/2.svg","v":"5aea61b58f","label":"Endstellung","frame":"0227-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0227-tension.svg"}]},"kh_konz":{"src":"ek","title":"Concentration Curls with Dumbbell","frames":[{"file":"kh_konz/1.svg","v":"8b9382c635","label":"Ausgangsstellung","frame":"0220-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0220-relaxation.svg"},{"file":"kh_konz/2.svg","v":"3edd8d976d","label":"Endstellung","frame":"0220-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0220-tension.svg"}]},"kh_kickback":{"src":"ek","title":"Triceps Kickback with Dumbbell","frames":[{"file":"kh_kickback/1.svg","v":"37490940cd","label":"Ausgangsstellung","frame":"0204-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0204-relaxation.svg"},{"file":"kh_kickback/2.svg","v":"2210c6ffe5","label":"Endstellung","frame":"0204-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0204-tension.svg"}]},"kh_trizeps_ok":{"src":"ek","title":"Seated Triceps Press with Dumbbell","frames":[{"file":"kh_trizeps_ok/1.svg","v":"10b7faec1e","label":"Ausgangsstellung","frame":"0194-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0194-relaxation.svg"},{"file":"kh_trizeps_ok/2.svg","v":"758cba2cf4","label":"Endstellung","frame":"0194-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0194-tension.svg"}]},"kh_rdl":{"src":"wg","title":"Dumbbell Romanian Deadlift","frames":[{"file":"kh_rdl/1.svg","v":"6dfddc094c","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-romanian-deadlift/frame-1.svg"},{"file":"kh_rdl/2.svg","v":"c7c9762267","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/dumbbell-romanian-deadlift/frame-3.svg"}]},"kh_shrug":{"src":"ek","title":"Shoulder Shrugs: Dumbbell","frames":[{"file":"kh_shrug/1.svg","v":"c521992d91","label":"Ausgangsstellung","frame":"0005-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0005-relaxation.svg"},{"file":"kh_shrug/2.svg","v":"321b046c93","label":"Endstellung","frame":"0005-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0005-tension.svg"}]},"kh_farmer":{"src":"wg","title":"Farmer Carry","frames":[{"file":"kh_farmer/1.svg","v":"bc8f0756da","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/farmer-carry/frame-1.svg"},{"file":"kh_farmer/2.svg","v":"2ccc47e8c4","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/farmer-carry/frame-3.svg"}]},"kh_boden":{"src":"ek","title":"One Arm Barbell Floor Press","frames":[{"file":"kh_boden/1.svg","v":"ddcd6dc41e","label":"Ausgangsstellung","frame":"0070-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0070-relaxation.svg"},{"file":"kh_boden/2.svg","v":"685ce8cbe1","label":"Endstellung","frame":"0070-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0070-tension.svg"}]},"kb_crossover":{"src":"wg","title":"Cable Fly","frames":[{"file":"kb_crossover/1.svg","v":"3f5026d95b","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-fly/frame-1.svg","up":{"title":"0048-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0048-tension.svg"}},{"file":"kb_crossover/2.svg","v":"a33c698af5","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-fly/frame-2.svg"}]},"kb_seit":{"src":"wg","title":"Cable Lateral Raise","frames":[{"file":"kb_seit/1.svg","v":"c302da93c0","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-lateral-raise/frame-3.svg"},{"file":"kb_seit/2.svg","v":"afc5963456","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-lateral-raise/frame-2.svg"}]},"kb_armzug":{"src":"ek","title":"Straight Arm Push Down","frames":[{"file":"kb_armzug/1.svg","v":"fed9022968","label":"Ausgangsstellung","frame":"0092-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0092-relaxation.svg"},{"file":"kb_armzug/2.svg","v":"b09ee4af17","label":"Endstellung","frame":"0092-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0092-tension.svg"}]},"kb_crunch":{"src":"wg","title":"Cable Crunch","frames":[{"file":"kb_crunch/1.svg","v":"00650cfdcb","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-crunch/frame-1.svg","up":{"title":"0288-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0288-tension.svg"}},{"file":"kb_crunch/2.svg","v":"51b76ed77f","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-crunch/frame-2.svg"},{"file":"kb_crunch/3.svg","v":"3c3b97cee5","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/cable-crunch/frame-3.svg"}]},"kb_kickback":{"src":"ek","title":"One Legged Cable Kickback","frames":[{"file":"kb_kickback/1.svg","v":"ba84f2ce1a","label":"Ausgangsstellung","frame":"0112-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0112-relaxation.svg"},{"file":"kb_kickback/2.svg","v":"28af73bbcd","label":"Endstellung","frame":"0112-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0112-tension.svg"}]},"ma_butterfly":{"src":"wg","title":"Pec Deck","frames":[{"file":"ma_butterfly/1.svg","v":"67dbb75e1d","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck/frame-1.svg"},{"file":"ma_butterfly/2.svg","v":"8a811c865e","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck/frame-2.svg"},{"file":"ma_butterfly/3.svg","v":"6da307f8e4","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pec-deck/frame-3.svg"}]},"ma_schulter":{"src":"wg","title":"Machine Shoulder Press","frames":[{"file":"ma_schulter/1.svg","v":"305775216c","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-shoulder-press/frame-1.svg"},{"file":"ma_schulter/2.svg","v":"9058b0488f","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/machine-shoulder-press/frame-3.svg"}]},"ma_hack":{"src":"wg","title":"Hack Squat","frames":[{"file":"ma_hack/1.svg","v":"7dc55e6ec5","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hack-squat/frame-1.svg","up":{"title":"0123-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0123-tension.svg"}},{"file":"ma_hack/2.svg","v":"21b5ccbc64","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hack-squat/frame-2.svg"},{"file":"ma_hack/3.svg","v":"4e7823bcf0","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hack-squat/frame-3.svg"}]},"ma_beinb_l":{"src":"ek","title":"Lying Leg Curl Machine","frames":[{"file":"ma_beinb_l/1.svg","v":"92f3c57d32","label":"Ausgangsstellung","frame":"0117-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0117-relaxation.svg"},{"file":"ma_beinb_l/2.svg","v":"a871fffe97","label":"Endstellung","frame":"0117-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0117-tension.svg"}]},"ma_abd":{"src":"wg","title":"Hip Abduction Machine","frames":[{"file":"ma_abd/1.svg","v":"7ad101f999","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-abduction-machine/frame-1.svg"},{"file":"ma_abd/2.svg","v":"b76b0badf7","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hip-abduction-machine/frame-2.svg"}]},"ma_waden_st":{"src":"ek","title":"Standing Calf Raises using Machine","frames":[{"file":"ma_waden_st/1.svg","v":"010472af0b","label":"Ausgangsstellung","frame":"0282-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0282-relaxation.svg"},{"file":"ma_waden_st/2.svg","v":"263289601b","label":"Endstellung","frame":"0282-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0282-tension.svg"}]},"ma_waden_si":{"src":"ek","title":"Seated Calf Raise using Machine","frames":[{"file":"ma_waden_si/1.svg","v":"3ad6fd38a6","label":"Ausgangsstellung","frame":"0279-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0279-relaxation.svg"},{"file":"ma_waden_si/2.svg","v":"4999515c8f","label":"Endstellung","frame":"0279-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0279-tension.svg"}]},"ma_mp_kb":{"src":"ek","title":"Squats: Smith Machine","frames":[{"file":"ma_mp_kb/1.svg","v":"652f589489","label":"Ausgangsstellung","frame":"0124-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0124-relaxation.svg"},{"file":"ma_mp_kb/2.svg","v":"9969d58e4f","label":"Endstellung","frame":"0124-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0124-tension.svg"}]},"ma_mp_bank":{"src":"ek","title":"Bench Press: Smith Machine","frames":[{"file":"ma_mp_bank/1.svg","v":"170d6a929b","label":"Ausgangsstellung","frame":"0078-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0078-relaxation.svg"},{"file":"ma_mp_bank/2.svg","v":"ac1ca4fda4","label":"Endstellung","frame":"0078-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0078-tension.svg"}]},"ma_dips":{"src":"ek","title":"Triceps Dips: Machine","frames":[{"file":"ma_dips/1.svg","v":"5ea24f2961","label":"Ausgangsstellung","frame":"0171-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0171-relaxation.svg"},{"file":"ma_dips/2.svg","v":"a1b96c054a","label":"Endstellung","frame":"0171-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0171-tension.svg"}]},"eg_dips":{"src":"ek","title":"Triceps Dips: Body Weight","frames":[{"file":"eg_dips/1.svg","v":"1e44ae9e96","label":"Ausgangsstellung","frame":"0172-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0172-relaxation.svg"},{"file":"eg_dips/2.svg","v":"3d21715ec4","label":"Endstellung","frame":"0172-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0172-tension.svg"}]},"eg_bankdips":{"src":"wg","title":"Chair Dip","frames":[{"file":"eg_bankdips/1.svg","v":"1709651f7f","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chair-dip/frame-2.svg"},{"file":"eg_bankdips/2.svg","v":"ae1e841d3a","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chair-dip/frame-3.svg"}]},"eg_klimmzug":{"src":"wg","title":"Chin-up","frames":[{"file":"eg_klimmzug/1.svg","v":"a37ffdf1c4","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chin-up/frame-1.svg","up":{"title":"0090-tension.svg","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0090-tension.svg"}},{"file":"eg_klimmzug/2.svg","v":"9fd8565a40","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/chin-up/frame-2.svg"}]},"eg_liegestuetz":{"src":"ek","title":"Push Up: Body Weight","frames":[{"file":"eg_liegestuetz/1.svg","v":"19a6953ea9","label":"Ausgangsstellung","frame":"0077-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0077-relaxation.svg"},{"file":"eg_liegestuetz/2.svg","v":"0e0a28bc2d","label":"Endstellung","frame":"0077-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0077-tension.svg"}]},"eg_rudern":{"src":"ek","title":"Body Row","frames":[{"file":"eg_rudern/1.svg","v":"c75967e288","label":"Ausgangsstellung","frame":"0086-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0086-relaxation.svg"},{"file":"eg_rudern/2.svg","v":"b99ab8983f","label":"Endstellung","frame":"0086-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0086-tension.svg"}]},"eg_beinheben":{"src":"wg","title":"Hanging Knee Raise","frames":[{"file":"eg_beinheben/1.svg","v":"c77cc38137","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hanging-knee-raise/frame-1.svg"},{"file":"eg_beinheben/2.svg","v":"12d2d8d132","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hanging-knee-raise/frame-3.svg"}]},"eg_crunch":{"src":"wg","title":"Weighted Crunch","frames":[{"file":"eg_crunch/1.svg","v":"90d47a4070","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/weighted-crunch/frame-1.svg"},{"file":"eg_crunch/2.svg","v":"46892bd59b","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/weighted-crunch/frame-2.svg"}]},"eg_seitstuetz":{"src":"ek","title":"Side Plank","frames":[{"file":"eg_seitstuetz/1.svg","v":"2f4f8e32d5","label":"Ausgangsstellung","frame":"0113-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0113-relaxation.svg"},{"file":"eg_seitstuetz/2.svg","v":"e7390094cd","label":"Endstellung","frame":"0113-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0113-tension.svg"}]},"eg_twist":{"src":"wg","title":"Russian Twist","frames":[{"file":"eg_twist/1.svg","v":"b80096942f","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist/frame-1.svg"},{"file":"eg_twist/2.svg","v":"3341f6f217","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist/frame-2.svg"},{"file":"eg_twist/3.svg","v":"a8097e636b","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/russian-twist/frame-3.svg"}]},"eg_ausfall_v":{"src":"wg","title":"Forward Lunge","frames":[{"file":"eg_ausfall_v/1.svg","v":"a48b108597","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/forward-lunge/frame-1.svg"},{"file":"eg_ausfall_v/2.svg","v":"d97a531791","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/forward-lunge/frame-2.svg"},{"file":"eg_ausfall_v/3.svg","v":"ddb42a6d6e","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/forward-lunge/frame-3.svg"}]},"eg_bulgar":{"src":"wg","title":"Bulgarian Split Squat","frames":[{"file":"eg_bulgar/1.svg","v":"63dceeea95","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bulgarian-split-squat/frame-1.svg"},{"file":"eg_bulgar/2.svg","v":"51fb8e0d9e","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bulgarian-split-squat/frame-2.svg"}]},"eg_stepup":{"src":"ek","title":"Step Ups: Dumbbell","frames":[{"file":"eg_stepup/1.svg","v":"d216c016ce","label":"Ausgangsstellung","frame":"0137-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0137-relaxation.svg"},{"file":"eg_stepup/2.svg","v":"a82ff64cec","label":"Endstellung","frame":"0137-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0137-tension.svg"}]},"eg_waden1":{"src":"wg","title":"Single-Leg Calf Raise","frames":[{"file":"eg_waden1/1.svg","v":"efc87a332a","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-calf-raise/frame-2.svg"},{"file":"eg_waden1/2.svg","v":"5f79277e96","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-calf-raise/frame-3.svg"}]},"eg_kniebeuge":{"src":"wg","title":"Bodyweight Squat","frames":[{"file":"eg_kniebeuge/1.svg","v":"498ae89a96","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bodyweight-squat/frame-1.svg"},{"file":"eg_kniebeuge/2.svg","v":"e64ef2b1ec","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bodyweight-squat/frame-2.svg"},{"file":"eg_kniebeuge/3.svg","v":"915383d715","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/bodyweight-squat/frame-3.svg"}]},"eg_ausfall_r":{"src":"ek","title":"Lunges: Dumbbell (Rear)","frames":[{"file":"eg_ausfall_r/1.svg","v":"aa5b6eea21","label":"Ausgangsstellung","frame":"0129-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0129-relaxation.svg"},{"file":"eg_ausfall_r/2.svg","v":"24267b897d","label":"Endstellung","frame":"0129-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0129-tension.svg"}]},"eg_ausfall_s":{"src":"wg","title":"Lateral Lunge","frames":[{"file":"eg_ausfall_s/1.svg","v":"99d1dd72f0","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-lunge/frame-1.svg"},{"file":"eg_ausfall_s/2.svg","v":"17dfcc2ce0","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-lunge/frame-2.svg"},{"file":"eg_ausfall_s/3.svg","v":"c1f4b465fd","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/lateral-lunge/frame-3.svg"}]},"eg_wandsitz":{"src":"wg","title":"Wall Sit","frames":[{"file":"eg_wandsitz/1.svg","v":"28551e6070","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-sit/frame-1.svg"},{"file":"eg_wandsitz/2.svg","v":"0df5b4bd9e","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/wall-sit/frame-3.svg"}]},"eg_bridge1":{"src":"wg","title":"Single-Leg Glute Bridge","frames":[{"file":"eg_bridge1/1.svg","v":"3aad79042b","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-glute-bridge/frame-1.svg"},{"file":"eg_bridge1/2.svg","v":"8c13d2044a","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-glute-bridge/frame-2.svg"},{"file":"eg_bridge1/3.svg","v":"f320fb4245","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-glute-bridge/frame-3.svg"}]},"eg_rdl1":{"src":"wg","title":"Single-Leg Romanian Deadlift","frames":[{"file":"eg_rdl1/1.svg","v":"82292b758e","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-romanian-deadlift/frame-1.svg"},{"file":"eg_rdl1/2.svg","v":"deef5de3ba","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/single-leg-romanian-deadlift/frame-2.svg"}]},"eg_nordic":{"src":"wg","title":"Nordic Hamstring Curl","frames":[{"file":"eg_nordic/1.svg","v":"640b5521d2","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/nordic-hamstring-curl/frame-1.svg"},{"file":"eg_nordic/2.svg","v":"18349e22bc","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/nordic-hamstring-curl/frame-3.svg"}]},"eg_ls_knie":{"src":"wg","title":"Knee Push-up","frames":[{"file":"eg_ls_knie/1.svg","v":"7285f47435","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/knee-push-up/frame-1.svg"},{"file":"eg_ls_knie/2.svg","v":"3aba8f0938","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/knee-push-up/frame-2.svg"},{"file":"eg_ls_knie/3.svg","v":"0b105a92bb","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/knee-push-up/frame-3.svg"}]},"eg_ls_ab":{"src":"wg","title":"Decline Push-up","frames":[{"file":"eg_ls_ab/1.svg","v":"54c18c7ff1","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/decline-push-up/frame-1.svg"},{"file":"eg_ls_ab/2.svg","v":"57c3dc9d22","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/decline-push-up/frame-2.svg"},{"file":"eg_ls_ab/3.svg","v":"74f62db661","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/decline-push-up/frame-3.svg"}]},"eg_pike":{"src":"wg","title":"Pike Push-up","frames":[{"file":"eg_pike/1.svg","v":"74ce3ae3a5","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pike-push-up/frame-2.svg"},{"file":"eg_pike/2.svg","v":"08db69ec5f","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/pike-push-up/frame-3.svg"}]},"eg_klimm_neg":{"src":"wg","title":"Negative Pull-up","frames":[{"file":"eg_klimm_neg/1.svg","v":"39c910c40f","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/negative-pull-up/frame-3.svg"},{"file":"eg_klimm_neg/2.svg","v":"c1bb42a330","label":"Bild 2 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/negative-pull-up/frame-1.svg"}]},"eg_hollow":{"src":"wg","title":"Hollow Body Hold","frames":[{"file":"eg_hollow/1.svg","v":"0fba72a8a4","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hollow-body-hold/frame-2.svg"},{"file":"eg_hollow/2.svg","v":"fba108c037","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/hollow-body-hold/frame-3.svg"}]},"eg_radcrunch":{"src":"ek","title":"Air Bike","frames":[{"file":"eg_radcrunch/1.svg","v":"b33a69e47d","label":"Ausgangsstellung","frame":"0284-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0284-relaxation.svg"},{"file":"eg_radcrunch/2.svg","v":"f58622cf87","label":"Endstellung","frame":"0284-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0284-tension.svg"}]},"eg_mountain":{"src":"wg","title":"Mountain Climber","frames":[{"file":"eg_mountain/1.svg","v":"5a92c9b74f","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/mountain-climber/frame-2.svg"},{"file":"eg_mountain/2.svg","v":"63e324cdb7","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/mountain-climber/frame-3.svg"}]},"eg_burpee":{"src":"wg","title":"Burpee","frames":[{"file":"eg_burpee/1.svg","v":"ee9ea733c3","label":"Bild 1 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/burpee/frame-2.svg"},{"file":"eg_burpee/2.svg","v":"a7bd812dcf","label":"Bild 2 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/burpee/frame-1.svg"}]},"eg_hampelmann":{"src":"wg","title":"Jumping Jack","frames":[{"file":"eg_hampelmann/1.svg","v":"262dcd71af","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jumping-jack/frame-3.svg"},{"file":"eg_hampelmann/2.svg","v":"b48733ce2d","label":"Bild 2 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/jumping-jack/frame-1.svg"}]},"kt_swing":{"src":"wg","title":"Kettlebell Swing","frames":[{"file":"kt_swing/1.svg","v":"ec3479a320","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kettlebell-swing/frame-3.svg"},{"file":"kt_swing/2.svg","v":"caefb95b57","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/kettlebell-swing/frame-2.svg"}]},"ba_fp":{"src":"wg","title":"Banded Face Pull","frames":[{"file":"ba_fp/1.svg","v":"b216cdf83e","label":"Bild 1 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-face-pull/frame-3.svg"},{"file":"ba_fp/2.svg","v":"2cd451bc0e","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-face-pull/frame-2.svg"}]},"ba_rudern":{"src":"wg","title":"Banded Row","frames":[{"file":"ba_rudern/1.svg","v":"b31691bb95","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-row/frame-1.svg"},{"file":"ba_rudern/2.svg","v":"ac73cc5a37","label":"Bild 2 von 2","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-row/frame-2.svg"}]},"ba_latzug":{"src":"wg","title":"Banded Lat Pulldown","frames":[{"file":"ba_latzug/1.svg","v":"7f084d250a","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lat-pulldown/frame-1.svg"},{"file":"ba_latzug/2.svg","v":"671ca93133","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lat-pulldown/frame-3.svg"}]},"ba_pallof":{"src":"wg","title":"Banded Pallof Press","frames":[{"file":"ba_pallof/1.svg","v":"1297318cb1","label":"Bild 1 von 2","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-pallof-press/frame-1.svg"},{"file":"ba_pallof/2.svg","v":"cea835729c","label":"Bild 2 von 2","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-pallof-press/frame-3.svg"}]},"ba_curl":{"src":"ek","title":"Quick Alternating Biceps Curls with Band","frames":[{"file":"ba_curl/1.svg","v":"0da359ddda","label":"Ausgangsstellung","frame":"0261-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0261-relaxation.svg"},{"file":"ba_curl/2.svg","v":"0b3913dc3b","label":"Endstellung","frame":"0261-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0261-tension.svg"}]},"ba_monster":{"src":"wg","title":"Banded Lateral Walk","frames":[{"file":"ba_monster/1.svg","v":"30b8aa45d8","label":"Bild 1 von 3","frame":"frame-1","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lateral-walk/frame-1.svg"},{"file":"ba_monster/2.svg","v":"5a81de8723","label":"Bild 2 von 3","frame":"frame-2","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lateral-walk/frame-2.svg"},{"file":"ba_monster/3.svg","v":"13ddbc43e2","label":"Bild 3 von 3","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/banded-lateral-walk/frame-3.svg"}]},"br":{"src":"oea","title":"Machine Chest Press","ai":true,"frames":[{"file":"br/1.svg","v":"677d21e344","label":"Einzelbild","frame":"machine-chest-press","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/machine-chest-press.svg"}]},"rsm":{"src":"oea","title":"Back Extension","ai":true,"frames":[{"file":"rsm/1.svg","v":"1801b59960","label":"Einzelbild","frame":"back-extension","url":"https://github.com/AlexMollard/Open-Exercise-Art/blob/0f11ea4680746970e58b83448cdcdb64e4fc2793/svg/back-extension.svg"}]},"dh_bb":{"src":"wg","title":"Seated Forward Fold","frames":[{"file":"dh_bb/1.svg","v":"7e34ee3fbf","label":"Einzelbild","frame":"frame-3","url":"https://github.com/bryllim/workout-guide/blob/aac599224bb9780305239607ef98540b7e0ce389/packages/workout-guide/assets/seated-forward-fold-stretch/frame-3.svg"}]},"ma_bauch":{"src":"ek","title":"Seated Ab Crunch with Cable","frames":[{"file":"ma_bauch/1.svg","v":"3a1e429602","label":"Ausgangsstellung","frame":"0288-relaxation","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0288-relaxation.svg"},{"file":"ma_bauch/2.svg","v":"5148001aa5","label":"Endstellung","frame":"0288-tension","url":"https://github.com/everkinetic/data/blob/446bb9a3d0c3beb6b84f7c9d77dfc8af707a2ab6/dist/svg/0288-tension.svg"}]},"bpk":{"src":"valo","title":"Brustpresse am Kabelturm","ai":true,"frames":[{"file":"bpk/1.svg","v":"a494dafb7a","label":"Ausgangsstellung","frame":"bpk-1","url":"/media/bpk/1.svg"},{"file":"bpk/2.svg","v":"d952d6a7bb","label":"Endstellung","frame":"bpk-2","url":"/media/bpk/2.svg"}]},"eg_superman":{"src":"valo","title":"Superman","ai":true,"frames":[{"file":"eg_superman/1.svg","v":"8cebafea7d","label":"Ausgangsstellung","frame":"eg_superman-1","url":"/media/eg_superman/1.svg"},{"file":"eg_superman/2.svg","v":"4a89cc2560","label":"Endstellung","frame":"eg_superman-2","url":"/media/eg_superman/2.svg"}]},"kt_getup":{"src":"valo","title":"Turkish Get-up","ai":true,"frames":[{"file":"kt_getup/1.svg","v":"04795f1548","label":"Ausgangsstellung","frame":"kt_getup-1","url":"/media/kt_getup/1.svg"},{"file":"kt_getup/2.svg","v":"18c9e8636e","label":"Endstellung","frame":"kt_getup-2","url":"/media/kt_getup/2.svg"}]},"eg_trizeps":{"src":"valo","title":"Trizepsstrecken an der Tischkante","ai":true,"frames":[{"file":"eg_trizeps/1.svg","v":"3f41b55222","label":"Ausgangsstellung","frame":"eg_trizeps-1","url":"/media/eg_trizeps/1.svg"},{"file":"eg_trizeps/2.svg","v":"10af3a2046","label":"Endstellung","frame":"eg_trizeps-2","url":"/media/eg_trizeps/2.svg"}]},"ba_druck":{"src":"valo","title":"Brustdrücken (Band)","ai":true,"frames":[{"file":"ba_druck/1.svg","v":"7a13198e69","label":"Ausgangsstellung","frame":"ba_druck-1","url":"/media/ba_druck/1.svg"},{"file":"ba_druck/2.svg","v":"96ecf8a8df","label":"Endstellung","frame":"ba_druck-2","url":"/media/ba_druck/2.svg"}]},"dh_ge":{"src":"valo","title":"Gesäß-Dehnung in Rückenlage","ai":true,"frames":[{"file":"dh_ge/1.svg","v":"0f0fb115f9","label":"Einzelbild","frame":"dh_ge-1","url":"/media/dh_ge/1.svg"}]}};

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
		"fit": "ähnlich",
		"note": "Abgebildet mit den Händen am Kopf; die Arme vor der Brust verschränken."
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
		"note": "Im Bild unten geht die Stange tiefer als nötig – bis knapp unter die Knie reicht."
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
	"rf": {
		"dir": "kh_revfly",
		"fit": "ähnlich",
		"note": "Abgebildet vorgebeugt mit Kurzhanteln statt an der Maschine."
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
	},
	"br": {
		"dir": "br",
		"fit": "genau"
	},
	"rsm": {
		"dir": "rsm",
		"fit": "ähnlich",
		"note": "Abgebildet an der Rückenstrecker-Bank (45°) statt an der sitzenden Maschine."
	},
	"dh_bb": {
		"dir": "dh_bb",
		"fit": "ähnlich",
		"note": "Abgebildet mit beiden Beinen gestreckt; das Bild zeigt nur den aufrechten Sitz vor dem Neigen."
	},
	"ma_bauch": {
		"dir": "ma_bauch",
		"fit": "ähnlich",
		"note": "Abgebildet sitzend am Kabelzug statt an der Bauchmaschine."
	},
	"bpk": {
		"dir": "bpk",
		"fit": "genau"
	},
	"eg_superman": {
		"dir": "eg_superman",
		"fit": "genau"
	},
	"kt_getup": {
		"dir": "kt_getup",
		"fit": "ähnlich",
		"note": "Zeigt nur Anfang und Ende; dazwischen über den Ellbogen zum Sitzen, Bein durchfädeln, Kniestand."
	},
	"eg_trizeps": {
		"dir": "eg_trizeps",
		"fit": "genau"
	},
	"ba_druck": {
		"dir": "ba_druck",
		"fit": "genau"
	},
	"dh_ge": {
		"dir": "dh_ge",
		"fit": "ähnlich",
		"note": "Von oben gezeichnet, nur die Ausgangsstellung: dann das untere Bein vom Boden lösen und den Oberschenkel sanft heranziehen."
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

export const MEDIA_GAPS = [];
