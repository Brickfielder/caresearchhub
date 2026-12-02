import followUp from '../../data/paper-follow-up.json';
import type { Paper } from './types';

export const studyDesigns = [
  'Intervention or trial',
  'Observational',
  'Qualitative or mixed methods',
  'Review',
  'Protocol',
  'Other or unclear'
] as const;

export const populations = [
  'Survivors/patients',
  'Family/caregivers',
  'Healthcare professionals',
  'Bystanders/public'
] as const;

export const recoveryStages = [
  ['early', 'Early recovery (up to 3 months)'],
  ['medium', 'Medium term (>3 to 12 months)'],
  ['long', 'Long term (>12 months)']
] as const;

const paperText = (paper: Paper): string => `${paper.title}\n${paper.abstract ?? ''}`.toLowerCase();

export const getPaperCountry = (paper: Paper): string | undefined =>
  paper.corrCountryName || paper.country;

export const classifyStudyDesign = (paper: Paper): string => {
  const title = paper.title.toLowerCase();
  const text = paperText(paper);
  if (/\bprotocol\b/.test(title)) return 'Protocol';
  if (
    /systematic review|scoping review|meta-analysis|literature review|narrative review/.test(text)
  ) {
    return 'Review';
  }
  if (
    /randomi[sz]ed|controlled trial|clinical trial|intervention study|feasibility study|pilot study|quasi-experimental/.test(
      text
    )
  ) {
    return 'Intervention or trial';
  }
  if (
    /qualitative|mixed[- ]methods|interview|focus group|thematic analysis|phenomenolog|ethnograph/.test(
      text
    )
  ) {
    return 'Qualitative or mixed methods';
  }
  if (
    /cohort|cross-sectional|observational|registry|retrospective|prospective|survey|case-control|longitudinal/.test(
      text
    )
  ) {
    return 'Observational';
  }
  return 'Other or unclear';
};

export const classifyPopulations = (paper: Paper): string[] => {
  const text = paperText(paper);
  return populations.filter((population) => {
    const pattern = {
      'Survivors/patients': /\bsurvivor|\bpatient/,
      'Family/caregivers':
        /\bcaregiver|\bcarer|\bfamil(?:y|ies)|\brelative|\bpartner|\bspouse|co-survivor|next[- ]of[- ]kin/,
      'Healthcare professionals':
        /healthcare professional|health care professional|\bclinician|\bnurse|\bphysician|\bparamedic|emergency medical|\bprovider/,
      'Bystanders/public': /\bbystander|lay responder|\blayperson|\bpublic\b/
    }[population];
    return pattern.test(text);
  });
};

type FollowUpUnit = 'day' | 'week' | 'month' | 'year';
type FollowUpTime = { value: number; unit: FollowUpUnit; through?: number };
type FollowUp = { timepoints: FollowUpTime[]; context?: string };
type RecoveryStage = (typeof recoveryStages)[number][0];

const followUpById = followUp as Readonly<Record<string, FollowUp | undefined>>;

export const getPaperFollowUp = (paper: Pick<Paper, 'id'>): FollowUp | undefined =>
  Object.hasOwn(followUpById, paper.id) ? followUpById[paper.id] : undefined;

const monthsPerUnit: Record<FollowUpUnit, number> = {
  day: 12 / 365,
  week: (7 * 12) / 365,
  month: 1,
  year: 12
};

export const classifyFollowUpTime = ({ value, unit, through = value }: FollowUpTime) => {
  const first = value * monthsPerUnit[unit];
  const last = through * monthsPerUnit[unit];
  // Reported windows can intersect multiple stages; discrete visits are matched separately.
  return recoveryStages
    .map(([stage]) => stage)
    .filter((stage) =>
      stage === 'early' ? first <= 3 : stage === 'medium' ? last > 3 && first <= 12 : last > 12
    );
};

export const classifyRecoveryStages = (paper: Paper): RecoveryStage[] => {
  const stages = new Set(getPaperFollowUp(paper)?.timepoints.flatMap(classifyFollowUpTime));
  return recoveryStages.map(([stage]) => stage).filter((stage) => stages.has(stage));
};

export const describePaperFollowUp = (paper: Paper): string | undefined => {
  const followUp = getPaperFollowUp(paper);
  if (!followUp) return undefined;

  const times = followUp.timepoints
    .map(({ value, unit, through }) =>
      through !== undefined
        ? `${value}–${through} ${unit}s`
        : `${value} ${unit}${value === 1 ? '' : 's'}`
    )
    .join(', ');
  return followUp.context ? `${times} (${followUp.context})` : times;
};
