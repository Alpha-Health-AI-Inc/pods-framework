# Research behind PODS

[White paper (PDF)](https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf) · [Data and code (ZIP)](../publication/pods-evidence-v1.2.zip) · [Period Health Guide](https://staging-www.alphahealth.one/pods/1.0/pods-period-health-guide.pdf) · [Hablist Member Guide](https://staging-www.alphahealth.one/pods/1.0/hablist-member-guide.pdf) · [All research](https://www.alphahealth.one/research)

## What do trackers document?

We reviewed the instructions for ten period trackers. For each field, we counted how many trackers had documentation that described recording it.

```mermaid
---
config:
  theme: base
  themeVariables:
    xyChart: {"backgroundColor": "#171B23", "titleColor": "#FFFFFF", "xAxisLabelColor": "#F1F2F5", "xAxisLineColor": "#727A88", "xAxisTickColor": "#727A88", "yAxisLabelColor": "#F1F2F5", "yAxisTitleColor": "#E2E6ED", "yAxisLineColor": "#727A88", "yAxisTickColor": "#727A88", "plotColorPalette": "#F35E83"}
---
xychart-beta
    title "Documented fields in 10 trackers"
    x-axis ["Date", "Flow", "Spotting", "Energy", "Start marker"]
    y-axis "Trackers" 0 --> 10
    bar [10, 6, 4, 3, 2]
```

All ten documented a calendar date, six described flow intensity, four described spotting, three described energy and two described an explicit start marker. We found no documentation for an explicit no-bleeding entry in the materials reviewed. A missing description leaves support unknown.

**Reproduce the chart.** In [the evidence bundle](../publication/pods-evidence-v1.2.zip), group `logging.csv` by `field` and count rows marked `T`. The chart shows five of the fourteen fields. The table covers recording behavior. See `routes.csv` for transfer results.

## Why separate flow from a confirmed start?

A tracker can record bleeding without recording which day someone marked as the start of a period. For example, when Read Your Body imports a Clue file, it can infer start dates from bleeding patterns. [Page 25 of the white paper](https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf#page=25) describes the import and cites Read Your Body’s instructions.

PODS records the person’s choice in the [confirmed starts extension](COMPATIBILITY.md#confirmed-period-starts). The [example file](../examples/confirmed-start.pods) shows how a start can occur on a date with no flow value.

## Reproduce the two-day shift

Pages 38–39 of the [white paper](https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf) compare two ways of reading the same fictional history. The [transfer example](../examples/hablist-transfer.pods) includes the dates needed to reproduce the comparison.

| Start used by the receiving app | Next confirmed start | Interval |
| --- | --- | --- |
| November 4, selected by the person | December 3 | 29 days |
| November 2, inferred from spotting | December 3 | 31 days |

The difference comes from changing the start date during import. To check your implementation, [import and re-export the file](../README.md#verify-a-round-trip). Both confirmed dates should survive, even though December 3 has no daily entry.

## Study materials

The [white paper](https://staging-www.alphahealth.one/pods/1.0/pods-white-paper.pdf) compares the published import and export instructions for ten trackers. Its [evidence bundle](../publication/pods-evidence-v1.2.zip) includes the source tables and fictional records used in the study. The paper and bundle share publication version 1.2. To test a PODS 1.0 implementation, use the [conformance cases](../test/vectors.json) and [storage checks](../READINESS.md).

## Related standards

[HL7’s Last Menstrual Period Observation](https://hl7.org/fhir/us/vr-common-library/StructureDefinition-Observation-last-menstrual-period.html) represents the first day of the last menstrual period. [IHE’s Menstrual Status profile](https://profiles.ihe.net/PCC/mAPS/1.0.0-comment/StructureDefinition-IHE.MenstrualStatus.html) describes menstrual status. PODS exchanges a dated diary. Version 1 defines no conversion to either clinical profile.
