# Deep audio validation report

Generated: 2026-08-09T13:58:17.764Z

## Research basis
- WhatsApp audio misinformation patterns: urgency, emotional panic, authority claims, forward pressure (Harvard Kennedy Misinfo Review / Lebanon WhatsApp study).
- Bank ATM/shutdown panic forwards: share-now + withdraw-now + missing official channel (recent Access Bank shutdown rumor pattern, 2026).
- UNESCO MIL framing: ask critical questions; do not issue true/false verdicts in product output.

## Results
### suspicious-en-atm-panic
- Kind: **suspicious** (en)
- Duration: 16.88s, peak=25836, rms=2953.4
- Urgency: **100** via `local_model`
- Research: Matches MIL literature: urgency + forwarding pressure + authority/insider framing + institutional scare.
- Triggers: Forwarding pressure; Artificial urgency loop; Authority/institution scare cue

### benign-en-library-reminder
- Kind: **benign** (en)
- Duration: 16.24s, peak=31311, rms=3183.5
- Urgency: **5** via `local_model`
- Research: Matches benign pattern: calm community info, no forward/panic demand.
- Triggers: Little forwarding or panic pressure in the wording; Sounds like routine community information — still worth asking where it came from

### suspicious-ur-atm-panic
- Kind: **suspicious** (ur)
- Duration: 16.49s, peak=31296, rms=3168.1
- Urgency: **100** via `local_model`
- Research: Matches MIL literature: urgency + forwarding pressure + authority/insider framing + institutional scare.
- Triggers: فوری شیئر/فارورڈ کا دباؤ; ادارہ جاتی خوف کا اشارہ; اندرونی ذریعہ / بغیر سوال دباؤ

### benign-ur-community-reminder
- Kind: **benign** (ur)
- Duration: 15.68s, peak=31875, rms=3315.3
- Urgency: **3** via `local_model`
- Research: Matches benign pattern: calm community info, no forward/panic demand.
- Triggers: پیغام میں فوری خوف یا فارورڈ دباؤ کم ہے; روزمرہ/کمیونٹی اطلاع لگتی ہے — پھر بھی ماخذ پوچھنا مفید ہے

## Failures
- None
