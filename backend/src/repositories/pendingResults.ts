// 実施日のある結果待ち選考だけを取得。予定だけでは実施済みと判断しない。
export const pendingResultsSql = `
  SELECT s.id AS step_id, s.step_name, s.performed_on,
         a.id AS application_id, a.application_label,
         c.name AS company_name, c.character_id
  FROM selection_steps s
  JOIN applications a ON a.id=s.application_id
  JOIN companies c ON c.id=a.company_id
  WHERE c.user_id=? AND a.status='in_progress'
    AND s.result='pending' AND s.performed_on IS NOT NULL AND s.performed_on<=?
  ORDER BY s.performed_on DESC, s.id DESC
`
