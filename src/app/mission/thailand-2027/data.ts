export const ministries = ["미디어","물품준비","의료","사역준비","물품관리","영상"];
export const tasks = ["핸드북과 공지 최신본 확인","학교별 구매 수량 확인","공용 약품과 보관 위치 확인","두 학교 진행표와 역할 점검","짐 번호와 운반 담당 확인","사진·영상 촬영 범위와 담당 확인"];
export function localDate(now: Date) {
 const zone = now.getTime()<Date.parse("2027-02-14T19:15:00+09:00") || now.getTime()>=Date.parse("2027-02-19T07:25:00+09:00") ? 9 : 7;
 return Math.floor((now.getTime()+zone*3600000-Date.UTC(2027,1,14))/86400000);
}