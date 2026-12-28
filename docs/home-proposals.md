# 홈 수정안

대표나 관리자가 연결한 AI가 홈 수정안을 올리고, 사람이 사이트 설정 화면에서 비교한 뒤 반영합니다. 서버에 AI 키가 없어도 됩니다.

## MCP 도구

대표와 관리자에게만 보입니다. 반영하는 도구는 없습니다.

| 도구 | 하는 일 | 권한 |
|---|---|---|
| `home_context` | 현재 홈 내용과 블로그에 공개된 회사 지식을 읽습니다 | `mcp:read` |
| `home_propose` | 수정안을 저장합니다. `requestId` 를 넣으면 [업무카드](./work-cards.md) 요청에 연결됩니다 | `mcp:learn`, `approved: true` |

### home_propose 예

```json
{
  "approved": true,
  "summary": "새로 공개한 글을 반영했습니다.",
  "changes": {
    "headline": { "value": "첫 문구", "evidence": ["<knowledgeId>"] },
    "points": [{ "title": "강점", "text": "설명", "evidence": ["<knowledgeId>"] }],
    "faq": [{ "q": "질문", "a": "답", "evidence": ["<knowledgeId>"] }],
    "sections": [{ "knowledgeId": "<knowledgeId>", "section": "know" }]
  }
}
```

바꿀 수 있는 항목은 `headline`, `intro`, `points`, `records`, `faq`, `sections` 입니다. 연락처, 사업자 정보, 대표 이미지, 게시 여부는 바꿀 수 없습니다.

## 규칙

- 근거는 블로그 목록에 보이는 것과 같은 기준(회사 지식 + 공개된 글)의 지식만 받습니다.
- 반영할 때 근거가 아직 공개돼 있는지 다시 확인합니다.
- 근거 글에 없는 숫자는 검토 화면에 표시합니다.
- 전체 반영은 보류한 항목을 건너뜁니다.
- 반영한 뒤 직접 고친 항목은 되돌리지 않습니다.
- 수정안은 `cw_home_proposals` 에 따로 저장합니다.
