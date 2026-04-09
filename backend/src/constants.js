export const STAGES = [
  'requirement',
  'design',
  'development',
  'backend',
  'testing',
  'operations'
];

export const STAGE_LABELS = {
  requirement: '需求',
  design: '设计',
  development: '前端',
  backend: '后端',
  testing: '测试',
  operations: '运营'
};

export function isValidStage(stage) {
  return STAGES.includes(stage);
}
