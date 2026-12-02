// 서버·인증 오류를 화면에 보여줄 한국어 문구로 바꾼다.
// 서버 함수 오류 코드는 docs/DB.md, 화면 문구는 docs/HANDOFF.md와 맞춘다.

const MESSAGES: Record<string, string> = {
  // 서버 함수 (complete_signup 등)
  not_authenticated: "다시 로그인해 주세요.",
  // 운영자 전체 알림 (2026-11-15)
  already_sent_today: "오늘은 이미 전체 알림을 보냈어요. 내일 다시 보낼 수 있어요.",
  invalid_notice: "제목은 30자, 내용은 100자까지 써 주세요.",
  // 사용자 차단 (2026-11-16)
  cannot_block: "이 글쓴이는 차단할 수 없어요.",
  // 사진 (2026-11-16)
  invalid_image: "사진을 다시 골라 주세요.",
  candidate_not_found: "후보를 찾지 못했어요. 화면을 새로 열어 주세요.",
  // 운영자 공식 설문 마감 연장 (2026-11-15)
  invalid_extend: "늘릴 날짜를 다시 골라 주세요.",
  extend_too_far: "설문은 오늘부터 최대 기간까지만 열어 둘 수 있어요. 더 짧게 늘려 주세요.",
  email_not_verified: "이메일 인증을 먼저 완료해 주세요.",
  domain_not_allowed: "가입할 수 있는 학교 이메일이 아니에요.",
  terms_not_agreed: "필수 약관에 동의해 주세요.",
  invalid_nickname: "닉네임은 2~12자로 입력해 주세요.",
  nickname_taken: "이미 사용 중인 닉네임이에요.",
  invalid_major_field: "전공 계열을 선택해 주세요.",
  invalid_degree_type: "과정을 선택해 주세요.",
  invalid_admission_year: "입학년도를 선택해 주세요.",
  already_student: "이미 학생으로 가입한 메일이에요. 단체는 다른 메일로 가입해 주세요.",
  invalid_org_kind: "단체 종류를 선택해 주세요.",
  invalid_org_name: "단체 이름은 2~30자로 입력해 주세요.",
  invalid_org_university: "학교를 선택해 주세요.",
  invalid_org_evidence: "증빙 링크는 http:// 또는 https://로 시작해야 해요.",
  invalid_org_description: "소개는 200자까지 쓸 수 있어요.",
  org_name_taken: "같은 이름의 단체가 이미 있어요.",

  // 응답 제출 (submit_response)
  not_student: "학생 계정만 설문에 응답할 수 있어요.",
  survey_not_found: "찾을 수 없는 설문이에요.",
  own_survey: "내가 올린 설문에는 응답할 수 없어요.",
  survey_closed: "마감된 설문이에요.",
  survey_full: "응답 인원이 다 찼어요.",
  // 설문 삭제 (delete_survey, 2026-11-10)
  survey_has_responses: "응답이 있는 설문은 삭제할 수 없어요. 마감만 할 수 있어요.",
  not_target: "응답 대상이 아닌 설문이에요.",
  already_responded: "이미 참여한 설문이에요.",
  invalid_answers: "모든 문항에 답해 주세요.",

  // 설문 등록 (create_survey)
  org_not_approved: "승인된 단체만 설문을 등록할 수 있어요.",
  not_allowed: "설문을 등록할 수 없는 계정이에요.",
  invalid_title: "제목은 2~60자로 입력해 주세요.",
  invalid_description: "설명은 500자까지 쓸 수 있어요.",
  invalid_category: "카테고리를 선택해 주세요.",

  // 설문 태그 (set_survey_tags)
  not_survey_owner: "내가 올린 설문만 바꿀 수 있어요.",
  too_many_tags: "태그를 너무 많이 골랐어요. 몇 개를 빼 주세요.",
  tag_not_found: "지금은 쓸 수 없는 태그예요. 다시 골라 주세요.",
  invalid_audience: "응답 대상을 다시 선택해 주세요.",
  invalid_target: "목표 인원을 다시 확인해 주세요.",
  invalid_days: "마감 기간을 다시 확인해 주세요.",
  invalid_questions: "문항과 선택지를 다시 확인해 주세요.",
  insufficient_points: "포인트가 부족해요.",

  // 결과 보기·마감 (get_survey_results, close_survey)
  not_owner: "내 설문만 볼 수 있어요.",
  invalid_visibility: "학교가 없는 계정은 '우리 학교만'을 고를 수 없어요.",

  // 응답자 정보 (complete_signup, update_my_demographics)
  invalid_gender: "성별을 선택해 주세요.",
  invalid_birth_year: "출생연도를 선택해 주세요.",
  demographics_locked: "이미 입력한 정보예요. 고치려면 ‘의견 보내기’로 문의해 주세요.",
  invalid_choice: "보기 중 하나를 골라 주세요.",
  invalid_post: "질문과 보기를 확인해 주세요. 보기는 서로 달라야 해요.",
  post_limit: "오늘은 글을 충분히 만들었어요. 내일 다시 만들어 주세요.",
  post_not_found: "없거나 숨겨진 글이에요.",
  already_voted: "이미 투표했어요.",
  invalid_invite: "없는 초대 코드예요. 다시 확인해 주세요.",
  invite_used: "초대 코드는 한 번만 입력할 수 있어요.",
  invite_expired: "초대 코드를 입력할 수 있는 기간이 지났어요. 가입하고 얼마 안 된 계정만 입력할 수 있어요.",
  invite_student_only: "친구 초대는 학생 계정만 쓸 수 있어요.",
  promo_exists: "이 설문은 이미 홍보했어요. 설문 하나에 홍보글 하나예요.",
  banned_word: "쓸 수 없는 말이 들어 있어요. 고쳐서 다시 올려 주세요.",
  nickname_cooldown: "닉네임은 바꾼 뒤 한동안 다시 바꿀 수 없어요.",
  nickname_student_only: "단체 계정은 단체 이름을 써요. 바꾸려면 문의해 주세요.",
  invalid_comment: "댓글은 1~200자로 적어 주세요.",
  comment_limit: "오늘은 댓글을 충분히 달았어요. 내일 다시 달아 주세요.",
  comment_not_found: "없거나 숨겨진 댓글이에요.",
  own_comment: "내 댓글에는 좋아요를 누를 수 없어요.",
  no_daily: "오늘의 질문이 없어요.",
  already_answered: "오늘의 질문에 이미 답했어요.",
  invalid_feedback: "종류를 고르고 내용을 적어 주세요.",

  // 웰컴 미션 (2026-11-12)
  students_only: "학생 계정만 참여할 수 있어요.",
  mission_not_started: "미션을 먼저 시작해 주세요.",
  mission_not_found: "없는 미션이에요.",
  mission_locked: "아직 열리지 않은 미션이에요.",
  mission_already_claimed: "이미 보상을 받은 미션이에요.",
  mission_not_done: "아직 미션을 다 하지 않았어요.",
  invalid_quiz_answers: "모든 문제에 답해 주세요.",
  invalid_interests: "관심 카테고리를 하나 이상 골라 주세요.",
  feedback_limit: "오늘은 의견을 충분히 보내 주셨어요. 내일 다시 보내 주세요.",

  // 제휴·광고 문의 · 보상 연락처 (2026-11-07)
  consent_required: "개인정보 수집·이용에 동의해 주세요.",
  invalid_phone: "휴대폰 번호를 다시 확인해 주세요. (예: 010-1234-5678)",
  invalid_email: "이메일 주소를 다시 확인해 주세요.",
  invalid_inquiry: "필수 칸을 모두 채워 주세요.",
  invalid_source: "옛썰을 알게 된 경로를 골라 주세요. '기타'는 직접 적어 주세요.",
  invalid_reward_note: "보상 안내를 2~300자로 적어 주세요.",
  not_reward_survey: "보상 연락처를 받지 않는 설문이에요.",
  not_responded: "응답을 마친 설문에만 연락처를 남길 수 있어요.",
  report_own_survey: "내 설문은 신고할 수 없어요.",
  already_reported: "이미 신고한 설문이에요. 운영자가 확인하고 있어요.",
  invalid_reason: "신고 사유를 골라 주세요.",
  survey_hidden: "신고가 접수되어 잠시 숨겨진 설문이에요.",
  org_must_publish: "지금은 단체 설문은 결과를 공개하는 조건으로 무료예요.",

  // 운영자 화면 (20261031000003_admin)
  not_admin: "운영자만 볼 수 있어요.",
  invalid_request: "잘못된 요청이에요. 다시 시도해 주세요.",
  reply_empty: "답변을 입력해 주세요.",
  reply_too_long: "답변은 1,000자까지 쓸 수 있어요.",
  feedback_not_found: "의견을 찾을 수 없어요.",
  reject_reason_required: "거절 사유를 입력해 주세요.",
  reject_reason_too_long: "거절 사유는 200자까지 쓸 수 있어요.",
  org_not_pending: "이미 처리된 단체예요.",

  // 월드컵 (20261101000002_worldcup)
  worldcup_not_found: "옛썰대전을 찾을 수 없어요.",
  already_played: "이미 참여한 옛썰대전이에요. 다시 하면 결과에 들어가지 않아요.",
  not_played: "한 판 끝내면 결과를 볼 수 있어요.",
  invalid_bracket: "대진이 올바르지 않아요. 처음부터 다시 해 주세요.",

  // 빙고·유형 테스트 (20261130000001_contents)
  content_not_found: "지금은 할 수 없는 콘텐츠예요.",
  content_not_played: "먼저 참여하면 결과를 볼 수 있어요.",
  // 친구 싱크로율 (20261204000001_friend_sync)
  sync_not_found: "연결이 끊긴 친구예요.",
  sync_code_invalid: "링크가 올바르지 않아요. 친구에게 다시 받아 주세요.",
  sync_self: "내가 보낸 링크예요. 친구에게 보내 주세요.",
  sync_blocked: "차단한 사이에서는 싱크로율을 볼 수 없어요.",

  // 교차 분석 (20261101000003_cross_results)
  invalid_cross: "하나 고르기·척도 문항으로만 나눠 볼 수 있어요.",

  // Supabase 인증
  over_email_send_rate_limit: "잠시 후 다시 보내 주세요.",
  otp_expired: "인증번호가 틀렸거나 만료됐어요.",
  weak_password: "비밀번호가 너무 쉬워요. 8자 이상으로 정해 주세요.",
  invalid_credentials: "이메일 또는 비밀번호가 맞지 않아요.",
  email_not_confirmed: "이메일 인증을 먼저 완료해 주세요.",
  over_request_rate_limit: "잠시 후 다시 시도해 주세요.",
};

const DEFAULT_MESSAGE = "잠시 후 다시 시도해 주세요.";

type ErrorLike = { code?: string; message?: string } | null | undefined;

export function errorMessage(error: ErrorLike): string {
  if (!error) return DEFAULT_MESSAGE;
  // 인증 오류는 code에, 서버 함수 오류는 message에 코드가 온다
  const known = MESSAGES[error.code ?? ""] ?? MESSAGES[error.message ?? ""];
  if (known) return known;
  // 사진 저장소 오류는 코드 없이 영어 문장으로 온다 (2026-12-03)
  if (/maximum allowed size/i.test(error.message ?? "")) return "사진이 너무 커요. 10MB보다 작은 사진을 골라 주세요.";
  if (/mime type .* not supported/i.test(error.message ?? "")) return "이 사진 형식은 올릴 수 없어요. jpg나 png 사진을 골라 주세요.";

  // 모르는 오류: 개발 중(__DEV__)에만 원인을 같이 보여준다. 출시 앱에는 안 보인다
  if (__DEV__) {
    return `${DEFAULT_MESSAGE}\n[개발용] ${error.code ?? "-"} / ${error.message ?? "-"}`;
  }
  return DEFAULT_MESSAGE;
}
