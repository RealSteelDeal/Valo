// Quellen aus Abschnitt 9 des Trainer-Berichts, nur die dort als geprüft markierten (1–21, 24–59, 61–86).
// Nicht aufgenommen: 22 und 23 (NSCA-Lehrbücher, nicht abrufbar) und 60 (AASM/SRS-Konsens, Volltext nicht
// abrufbar) – sie dienen nirgends als Beleg. 61–86 kamen am 4. 12. 2026 dazu (Plan aktualisieren, Ziele, BMI);
// Titel am Datensatz (Europe PMC bzw. nice.org.uk) abgeglichen. `note` erscheint im „Warum?“: „nur Zusammenfassung
// geprüft“ = nur die am Originaldatensatz gelesene Zusammenfassung trägt die Aussage (Entscheidung A12).
// Titel, Jahr, Evidenzart und URL wie im Bericht. Plan-Check, Tipps und Planvorschlag verweisen nur auf die Nummern.

export const SOURCES = {
	1: { short: 'ACSM 2026', title: 'Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults', year: 2026, type: 'Leitlinie', url: 'https://europepmc.org/article/PMC/PMC12965823' },
	2: { short: 'ACSM 2009', title: 'Progression models in resistance training for healthy adults', year: 2009, type: 'Leitlinie', url: 'https://europepmc.org/article/MED/19204579', note: 'nur Zusammenfassung geprüft' },
	3: { short: 'ACSM 2011', title: 'Quantity and quality of exercise …', year: 2011, type: 'Leitlinie', url: 'https://europepmc.org/article/MED/21694556' },
	4: { short: 'ACSM 2015 (Screening)', title: "Updating ACSM's Recommendations for Exercise Preparticipation Health Screening", year: 2015, type: 'Leitlinie', url: 'https://europepmc.org/article/MED/26473759' },
	5: { short: 'PAR-Q+ 2013', title: 'PAR-Q+ and ePARmed-X+', year: 2013, type: 'Praxis/Werkzeugbeschreibung', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3596208/', note: 'Original bei der Nachprüfung nicht abrufbar, nur ergänzend' },
	6: { short: 'WHO 2020', title: 'WHO 2020 guidelines on physical activity and sedentary behaviour', year: 2020, type: 'Leitlinie', url: 'https://europepmc.org/article/PMC/PMC7719906' },
	7: { short: 'Schoenfeld 2019', title: 'How many times per week should a muscle be trained …?', year: 2019, type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/30558493' },
	8: { short: 'Ramos-Campo 2024', title: 'Efficacy of Split Versus Full-Body Resistance Training …', year: 2024, type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/38595233' },
	9: { short: 'Schoenfeld 2017', title: 'Dose-response relationship between weekly resistance training volume and increases in muscle mass', year: 2017, type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/27433992' },
	10: { short: 'Pelland 2026', title: 'The Resistance Training Dose Response', year: 2026, type: 'Meta-Regression', url: 'https://doi.org/10.1007/s40279-025-02344-w' },
	11: { short: 'Iversen 2021', title: 'No Time to Lift?', year: 2021, type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC8449772' },
	12: { short: 'Kassiano 2022', title: 'Does Varying Resistance Exercises Promote Superior Muscle Hypertrophy and Strength Gains?', year: 2022, type: 'Review', url: 'https://europepmc.org/article/MED/35438660' },
	13: { short: 'Helms 2016', title: 'Application of the Repetitions in Reserve-Based RPE Scale', year: 2016, type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC4961270' },
	14: { short: 'Bell 2023', title: 'Integrating Deloading into Strength and Physique Sports Training Programmes: Delphi Consensus', year: 2023, type: 'Expertenkonsens', url: 'https://europepmc.org/article/PMC/PMC10511399' },
	15: { short: 'Refalo 2023', title: 'Influence of Resistance Training Proximity-to-Failure on Skeletal Muscle Hypertrophy', year: 2023, type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC9935748' },
	16: { short: 'Schumann 2022', title: 'Compatibility of Concurrent Aerobic and Strength Training …', year: 2022, type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC8891239' },
	17: { short: 'Rhodes 2017', title: 'Factors associated with participation in resistance training', year: 2017, type: 'Review', url: 'https://europepmc.org/article/MED/28404558' },
	18: { short: 'Smith 2014', title: 'An update of stabilisation exercises for low back pain', year: 2014, type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC4295260' },
	19: { short: 'Steffens 2016', title: 'Prevention of Low Back Pain', year: 2016, type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/26752509' },
	20: { short: 'Hayden 2021 (Cochrane)', title: 'Exercise therapy for chronic low back pain', year: 2021, type: 'Cochrane-Review', url: 'https://europepmc.org/abstract/MED/34580864' },
	21: { short: 'Andersen 2008', title: 'Effect of two contrasting types of physical exercise on chronic neck muscle pain', year: 2008, type: 'RCT', url: 'https://europepmc.org/article/MED/18163419' },
	24: { short: 'Schoenfeld 2016', title: 'Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy', year: 2016, type: 'Meta-Analyse', url: 'https://doi.org/10.1007/s40279-016-0543-8' },
	25: { short: 'Grgic 2018', title: 'Effect of Resistance Training Frequency on Gains in Muscular Strength', year: 2018, type: 'Meta-Analyse', url: 'https://doi.org/10.1007/s40279-018-0872-x' },
	26: { short: 'Ralston 2018', title: 'Weekly Training Frequency Effects on Strength Gain', year: 2018, type: 'Meta-Analyse', url: 'https://doi.org/10.1186/s40798-018-0149-9' },
	27: { short: 'Zhang 2025', title: 'Superset Versus Traditional Resistance Training Prescriptions', year: 2025, type: 'Meta-Analyse', url: 'https://doi.org/10.1007/s40279-025-02176-8' },
	28: { short: 'Baz-Valle 2019', title: 'The effects of exercise variation in muscle thickness, maximal strength and motivation in resistance trained men', year: 2019, type: 'Einzelstudie', url: 'https://doi.org/10.1371/journal.pone.0226989' },
	29: { short: 'Moesgaard 2022', title: 'Effects of Periodization on Strength and Muscle Hypertrophy in Volume-Equated Programs', year: 2022, type: 'Meta-Analyse', url: 'https://doi.org/10.1007/s40279-021-01636-1' },
	30: { short: 'Pedersen 2022', title: 'A randomized trial on the efficacy of split-body versus full-body resistance training in non-resistance trained women', year: 2022, type: 'RCT', url: 'https://doi.org/10.1186/s13102-022-00481-7' },
	31: { short: 'Schoenfeld 2015', title: 'Influence of Resistance Training Frequency on Muscular Adaptations in Well-Trained Men', year: 2015, type: 'RCT', url: 'https://doi.org/10.1519/jsc.0000000000000970' },
	32: { short: 'Wilson 2012', title: 'Concurrent training: a meta-analysis examining interference of aerobic and resistance exercises', year: 2012, type: 'Meta-Analyse', url: 'https://doi.org/10.1519/jsc.0b013e31823a3e2d' },
	33: { short: 'Murlasits 2018', title: 'The physiological effects of concurrent strength and endurance training sequence', year: 2018, type: 'Meta-Analyse', url: 'https://doi.org/10.1080/02640414.2017.1364405' },
	34: { short: 'Gao 2023', title: 'Effects of concurrent training sequence on VO2max and lower limb strength performance', year: 2023, type: 'Meta-Analyse', url: 'https://doi.org/10.3389/fphys.2023.1072679' },
	35: { short: 'Spiering 2021', title: 'Maintaining Physical Performance: The Minimal Dose of Exercise Needed …', year: 2021, type: 'narratives Review', url: 'https://doi.org/10.1519/jsc.0000000000003964' },
	36: { short: 'Shiri 2018', title: 'Exercise for the Prevention of Low Back Pain', year: 2018, type: 'Meta-Analyse', url: 'https://europepmc.org/abstract/MED/29053873' },
	37: { short: 'Saragiotto 2016', title: 'Motor control exercise for chronic non-specific low-back pain', year: 2016, type: 'Cochrane-Review', url: 'https://europepmc.org/abstract/MED/26742533' },
	38: { short: 'Hayden 2021 (Netzwerk)', title: 'Some types of exercise are more effective than others in people with chronic low back pain: a network meta-analysis', year: 2021, type: 'Netzwerk-Meta-Analyse', url: 'https://europepmc.org/abstract/MED/34538747' },
	39: { short: 'Owen 2020', title: 'Which specific modes of exercise training are most effective for treating low back pain?', year: 2020, type: 'Netzwerk-Meta-Analyse', url: 'https://europepmc.org/abstract/MED/31666220' },
	40: { short: 'Roffey 2010', title: 'Causal assessment of occupational sitting and low back pain', year: 2010, type: 'Review', url: 'https://europepmc.org/abstract/MED/20097618' },
	41: { short: 'Swain 2020', title: 'No consensus on causality of spine postures or physical exposure and low back pain', year: 2020, type: 'Umbrella-Review', url: 'https://europepmc.org/abstract/MED/31451200' },
	42: { short: 'Slater 2019', title: '„Sit Up Straight“: Time to Re-evaluate', year: 2019, type: 'Meinungsbeitrag', url: 'https://europepmc.org/abstract/MED/31366294' },
	43: { short: 'Boukabache 2021', title: 'Prolonged sitting and physical inactivity are associated with limited hip extension', year: 2021, type: 'Querschnittsstudie', url: 'https://europepmc.org/abstract/MED/33188982' },
	44: { short: 'Shrestha 2018', title: 'Workplace interventions for reducing sitting at work', year: 2018, type: 'Cochrane-Review', url: 'https://europepmc.org/abstract/MED/30556590' },
	45: { short: 'Kolber 2013', title: 'Characteristics of anterior shoulder instability and hyperlaxity in the weight-training population', year: 2013, type: 'Querschnittsstudie', url: 'https://europepmc.org/abstract/MED/22836608' },
	46: { short: 'Gross 1993', title: 'Anterior shoulder instability in weight lifters', year: 1993, type: 'Fallserie', url: 'https://europepmc.org/abstract/MED/8368423' },
	47: { short: 'Fees 1998', title: 'Upper extremity weight-training modifications for the injured athlete', year: 1998, type: 'Expertenmeinung', url: 'https://europepmc.org/abstract/MED/9784824' },
	48: { short: 'Noteboom 2024', title: 'Effects of bench press technique variations on musculoskeletal shoulder loads and potential injury risk', year: 2024, type: 'Modellstudie', url: 'https://europepmc.org/article/PMC/PMC11224528' },
	49: { short: 'Kolber 2010', title: 'Shoulder injuries attributed to resistance training: a brief review', year: 2010, type: 'Review', url: 'https://europepmc.org/abstract/MED/20508476' },
	50: { short: 'Goldenberg 2021', title: 'Rehabilitation Following Posterior Shoulder Stabilization', year: 2021, type: 'Praxisartikel', url: 'https://europepmc.org/article/PMC/PMC8168996' },
	51: { short: 'Villarreal-Espinosa 2024', title: 'Rehabilitation Protocol Variability Following Arthroscopic Bankart Repair and Remplissage', year: 2024, type: 'Review', url: 'https://europepmc.org/article/PMC/PMC11446737' },
	52: { short: 'Sherrington 2019', title: 'Exercise for preventing falls in older people living in the community', year: 2019, type: 'Cochrane-Review', url: 'https://europepmc.org/abstract/MED/30703272' },
	53: { short: 'Beck 2017', title: 'ESSA position statement on exercise prescription for the prevention and management of osteoporosis', year: 2017, type: 'Leitlinie', url: 'https://europepmc.org/abstract/MED/27840033' },
	54: { short: 'NSCA 2019 (Ältere)', title: 'Resistance Training for Older Adults: NSCA Position Statement', year: 2019, type: 'Leitlinie', url: 'https://europepmc.org/abstract/MED/31343601' },
	55: { short: 'Collado-Mateo 2021', title: 'Key Factors Associated with Adherence to Physical Exercise in Patients with Chronic Diseases and Older Adults', year: 2021, type: 'Umbrella-Review', url: 'https://europepmc.org/abstract/MED/33669679' },
	56: { short: 'Robinson 2024', title: 'Exploring the Dose-Response Relationship Between Estimated Resistance Training Proximity to Failure …', year: 2024, type: 'Meta-Regression', url: 'https://europepmc.org/abstract/MED/38970765' },
	57: { short: 'Morton 2018', title: 'Protein supplementation and resistance training-induced gains in muscle mass and strength', year: 2018, type: 'Meta-Analyse', url: 'https://europepmc.org/abstract/MED/28698222' },
	58: { short: 'Jäger 2017', title: 'ISSN Position Stand: protein and exercise', year: 2017, type: 'Leitlinie', url: 'https://europepmc.org/abstract/MED/28642676' },
	59: { short: 'Knowles 2018', title: 'Inadequate sleep and muscle strength: Implications for resistance training', year: 2018, type: 'Review', url: 'https://europepmc.org/abstract/MED/29422383' },
	61: { short: 'Oppert 2021 (EASO)', title: 'Exercise training in the management of overweight and obesity in adults: Synthesis of the evidence and recommendations from the European Association for the Study of Obesity Physical Activity Working Group', year: 2021, type: 'Leitlinie', url: 'https://europepmc.org/article/PMC/PMC8365734' },
	62: { short: 'Gowers 2026 (WOF)', title: 'The Role of Physical Activity in the Prevention and Management of Obesity: A Position Statement From the World Obesity Federation', year: 2026, type: 'Expertenkonsens', url: 'https://europepmc.org/article/PMC/PMC13243338' },
	63: { short: 'NICE NG246', title: 'Overweight and obesity management', year: 2025, type: 'Leitlinie', url: 'https://www.nice.org.uk/guidance/ng246' },
	64: { short: 'Alexander 2022 (OMA)', title: 'Nutrition and physical activity: An Obesity Medicine Association (OMA) Clinical Practice Statement 2022', year: 2022, type: 'Expertenkonsens', url: 'https://europepmc.org/article/PMC/PMC10661909' },
	65: { short: 'Mesinovic 2025', title: 'Exercise and dietary recommendations to preserve musculoskeletal health during weight loss in adults with obesity: A practical guide', year: 2025, type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC12534310' },
	66: { short: 'Barrow 2019', title: 'Exercise prescription for weight management in obese adults at risk for osteoarthritis: synthesis from a systematic review', year: 2019, type: 'Review', url: 'https://europepmc.org/article/PMC/PMC6925458' },
	67: { short: 'Baillot 2021', title: 'Physical activity motives, barriers, and preferences in people with obesity: A systematic review', year: 2021, type: 'Review', url: 'https://europepmc.org/article/PMC/PMC8221526' },
	68: { short: 'Zdziarski 2015', title: 'Chronic pain management in the obese patient: a focused review of key challenges and potential exercise solutions', year: 2015, type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC4332294' },
	69: { short: 'Kutzner 2012', title: 'Loading of the knee joint during ergometer cycling: telemetric in vivo data', year: 2012, type: 'Einzelstudie', url: 'https://europepmc.org/abstract/MED/23346556', note: 'nur Zusammenfassung geprüft' },
	70: { short: 'Johnson 2021 (ESSA)', title: 'Physical activity in the management of obesity in adults: A position statement from Exercise and Sport Science Australia', year: 2021, type: 'Leitlinie', url: 'https://europepmc.org/abstract/MED/34531124', note: 'nur Zusammenfassung geprüft' },
	71: { short: 'Donnelly 2009', title: 'Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults', year: 2009, type: 'Leitlinie', url: 'https://europepmc.org/article/MED/19127177', note: 'nur Zusammenfassung geprüft' },
	72: { short: 'Lopez 2021', title: 'Resistance Training Load Effects on Muscle Hypertrophy and Strength Gain: Systematic Review and Network Meta-analysis', year: 2021, type: 'Netzwerk-Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC8126497' },
	73: { short: 'Schoenfeld 2017 (Last)', title: 'Strength and Hypertrophy Adaptations Between Low- vs. High-Load Resistance Training: A Systematic Review and Meta-analysis', year: 2017, type: 'Meta-Analyse', url: 'https://europepmc.org/article/MED/28834797', note: 'nur Zusammenfassung geprüft' },
	74: { short: 'Schoenfeld 2021 (Kontinuum)', title: 'Loading Recommendations for Muscle Strength, Hypertrophy, and Local Endurance: A Re-Examination of the Repetition Continuum', year: 2021, type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC7927075' },
	75: { short: 'Grgic 2018 (Pausen)', title: 'Effects of Rest Interval Duration in Resistance Training on Measures of Muscular Strength: A Systematic Review', year: 2018, type: 'Review', url: 'https://europepmc.org/article/MED/28933024', note: 'nur Zusammenfassung geprüft' },
	76: { short: 'Schoenfeld 2016 (Pausen)', title: 'Longer Interset Rest Periods Enhance Muscle Strength and Hypertrophy in Resistance-Trained Men', year: 2016, type: 'RCT', url: 'https://europepmc.org/article/MED/26605807', note: 'nur Zusammenfassung geprüft' },
	77: { short: 'Singer 2024', title: 'Give it a rest: a systematic review with Bayesian meta-analysis on the effect of inter-set rest interval duration on muscle hypertrophy', year: 2024, type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC11349676' },
	78: { short: 'Bellicha 2021', title: 'Effect of exercise training on weight loss, body composition changes, and weight maintenance in adults with overweight or obesity: An overview of 12 systematic reviews and 149 studies', year: 2021, type: 'Umbrella-Review', url: 'https://europepmc.org/article/PMC/PMC8365736' },
	79: { short: 'Momma 2022', title: 'Muscle-strengthening activities are associated with lower risk and mortality in major non-communicable diseases: a systematic review and meta-analysis of cohort studies', year: 2022, type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC9209691' },
	80: { short: 'Foster 2001', title: 'A new approach to monitoring exercise training', year: 2001, type: 'Einzelstudie', url: 'https://europepmc.org/abstract/MED/11708692', note: 'nur Zusammenfassung geprüft' },
	81: { short: 'Coleman 2024', title: 'Gaining more from doing less? The effects of a one-week deload period during supervised resistance training on muscular adaptations', year: 2024, type: 'RCT', url: 'https://europepmc.org/article/PMC/PMC10809978' },
	82: { short: 'Halson 2014', title: 'Monitoring training load to understand fatigue in athletes', year: 2014, type: 'narratives Review', url: 'https://europepmc.org/article/PMC/PMC4213373' },
	83: { short: 'Meeusen 2013', title: 'Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the European College of Sport Science and the American College of Sports Medicine', year: 2013, type: 'Expertenkonsens', url: 'https://europepmc.org/abstract/MED/23247672', note: 'nur Zusammenfassung geprüft' },
	84: { short: 'Teixeira 2012', title: 'Exercise, physical activity, and self-determination theory: a systematic review', year: 2012, type: 'Review', url: 'https://europepmc.org/article/PMC/PMC3441783' },
	85: { short: 'Smith 2017 (Schmerz)', title: 'Should exercises be painful in the management of chronic musculoskeletal pain? A systematic review and meta-analysis', year: 2017, type: 'Meta-Analyse', url: 'https://europepmc.org/article/PMC/PMC5739826' },
	86: { short: 'Fyfe 2022', title: 'Minimal-Dose Resistance Training for Improving Muscle Mass, Strength, and Function: A Narrative Review of Current Evidence and Practical Considerations', year: 2022, type: 'narratives Review', url: 'https://europepmc.org/abstract/MED/34822137', note: 'nur Zusammenfassung geprüft' }
};

/** Kurze Einordnung der Evidenzart für das „Warum?“-Sheet. */
export const EVIDENCE_HINT = {
	'Leitlinie': 'Empfehlung einer Fachgesellschaft',
	'Meta-Analyse': 'Zusammenfassung vieler Studien',
	'Cochrane-Review': 'Systematische Übersicht',
	'RCT': 'Einzelne kontrollierte Studie',
	'Querschnittsstudie': 'Beobachtung zu einem Zeitpunkt, kein Ursache-Beleg',
	'Fallserie': 'Wenige Fälle, schwacher Beleg',
	'Expertenmeinung': 'Meinung, kein Studienbeleg',
	'Expertenkonsens': 'Befragung von Fachleuten',
	'Modellstudie': 'Rechenmodell',
	'narratives Review': 'Übersicht ohne festes Verfahren',
	'Review': 'Übersicht',
	'Umbrella-Review': 'Übersicht über Übersichten',
	'Netzwerk-Meta-Analyse': 'Vergleich vieler Verfahren',
	'Meta-Regression': 'Auswertung vieler Studien',
	'Einzelstudie': 'Einzelne Studie',
	'Praxisartikel': 'Praxisbeschreibung',
	'Meinungsbeitrag': 'Meinung',
	'Praxis/Werkzeugbeschreibung': 'Beschreibung eines Werkzeugs'
};

export const sourceOf = (n) => SOURCES[n] || null;

/**
 * Fließtext mit Quellennummern („… taugt [2][13].“) für die Anzeige: jede Gruppe von Nummern wird zu Kurznamen
 * („[ACSM 2009, Helms 2016]“), dazu die Quellen in Reihenfolge des ersten Vorkommens. Unbekannte Nummern bleiben stehen.
 */
export function cite(text) {
	const sources = [];
	const out = String(text ?? '').replace(/(?:\[\d+\])+/g, (group) => {
		const nums = [...group.matchAll(/\d+/g)].map((m) => Number(m[0]));
		if (!nums.every(sourceOf)) return group;
		for (const n of nums) if (!sources.some((s) => s.n === n)) sources.push({ n, ...sourceOf(n) });
		return `[${nums.map((n) => sourceOf(n).short).join(', ')}]`;
	});
	return { text: out, sources };
}
