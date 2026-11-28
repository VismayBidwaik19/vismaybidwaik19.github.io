-- 본 모집 직전에 SQL Editor에서 한 번만 실행한다.
-- 팀원 시험 응답과 그때 발급된 피규어 번호를 모두 지워서, 실제 참가자가 No. 01부터 받게 한다.
-- 지운 데이터는 되돌릴 수 없으니 모집을 시작한 뒤에는 실행하지 않는다.
delete from public.figures;
delete from public.responses;
