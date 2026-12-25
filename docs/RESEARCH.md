# Research behind PODS

## Why separate flow from a confirmed start?

A file can tell a receiving app when someone logged bleeding without telling it which day they marked as the start of a period. [Read Your Body’s Clue import instructions](https://readyourbody.zendesk.com/hc/en-gb/articles/4402825050642-Clue-import-instructions) describe how its importer reconstructs starts from bleeding records.

PODS records the person’s choice in the [confirmed starts extension](COMPATIBILITY.md#confirmed-period-starts). The [example file](../examples/confirmed-start.pods) shows how a start can occur on a date with no flow value.

## Study materials

The [white paper](../publication/pods-white-paper.pdf) compares the published import and export instructions for ten trackers. Its [evidence bundle](../publication/pods-evidence-v1.2.zip) includes the source tables and fictional records used in the study. The paper and bundle share publication version 1.2. To test a PODS 1.0 implementation, use the [conformance cases](../test/vectors.json) and [storage checks](../READINESS.md).

## Related standards

[HL7’s Last Menstrual Period Observation](https://hl7.org/fhir/us/vr-common-library/StructureDefinition-Observation-last-menstrual-period.html) represents the first day of the last menstrual period. [IHE’s Menstrual Status profile](https://profiles.ihe.net/PCC/mAPS/1.0.0-comment/StructureDefinition-IHE.MenstrualStatus.html) describes menstrual status. PODS exchanges a dated diary. Version 1 defines no conversion to either clinical profile.
