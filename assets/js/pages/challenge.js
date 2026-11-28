import { loadHeritageData } from "../shared/heritage.js";
import { renderNavigation } from "../shared/navigation.js";
import { routeUrl } from "../shared/routes.js";

const get = id => document.getElementById(id);
const status = get("challenge-status");
const start = get("challenge-start");
const play = get("challenge-play");
const results = get("challenge-results");
const form = get("question-form");
const fields = get("question-fields");
const options = get("answer-options");
const submit = get("submit-answer");
const next = get("next-question");
const feedback = get("question-feedback");
const progress = get("answered-progress");

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

const hasText = value => typeof value === "string" && value.trim().length > 0;

function validSource(source) {
  if (!source || !hasText(source.title) || !hasText(source.publisher) || !hasText(source.url)) return false;
  try {
    const url = new URL(source.url);
    return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validateQuestions(questions, projectsById) {
  if (!Array.isArray(questions) || !questions.length) throw new Error("题库应包含至少一道题。");
  const ids = new Set();
  for (const [index, question] of questions.entries()) {
    const fail = message => { throw new Error(`第 ${index + 1} 题：${message}`); };
    if (!question || !hasText(question.id) || ids.has(question.id)) fail("题目 ID 缺失或重复。");
    ids.add(question.id);
    if (!hasText(question.prompt) || !hasText(question.explanation)) fail("缺少题干或解析。");
    const choices = question.options;
    if (!Array.isArray(choices) || choices.length !== 4 ||
        !choices.every(choice => choice && hasText(choice.id) && hasText(choice.text))) fail("需要四个有效选项。");
    if (new Set(choices.map(choice => choice.id)).size !== 4) fail("选项 ID 重复。");
    if (!choices.some(choice => choice.id === question.correctOptionId)) fail("正确答案 ID 未对应任何选项。");
    if (!Array.isArray(question.projectIds) || !question.projectIds.length ||
        !question.projectIds.every(id => Number.isInteger(id) && projectsById.has(id))) fail("关联的项目 ID 无效。");
    if (!Array.isArray(question.sources) || !question.sources.length ||
        !question.sources.every(validSource)) fail("缺少可用的资料来源链接。");
  }
}

async function loadQuestions() {
  const response = await fetch(new URL("../../../data/challenge.json", import.meta.url));
  if (!response.ok) throw new Error(`题库请求失败（HTTP ${response.status}）。`);
  return response.json();
}

async function loadStories() {
  const response = await fetch(new URL("../../../data/stories.json", import.meta.url));
  if (!response.ok) throw new Error("故事资料加载失败。");
  const stories = await response.json();
  if (!Array.isArray(stories)) throw new Error("故事资料格式无效。");
  return stories;
}

function sourceItems(sources) {
  return sources.map(source => {
    const item = element("li");
    const link = element("a", `${source.publisher}《${source.title}》`);
    link.className = "text-link";
    link.href = source.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    item.append(link);
    return item;
  });
}

function readingLink(label, route, id) {
  const href = new URL(routeUrl(route));
  href.searchParams.set("id", id);
  const link = element("a", label);
  link.className = "text-link";
  link.href = href;
  return link;
}

function projectRegion({ province, city }) {
  return [...new Set([province, city])].filter(Boolean).join(" · ");
}

function answerRecord(question, choice) {
  const correct = question.options.find(option => option.id === question.correctOptionId);
  return { question, choice, correct, passed: choice.id === correct.id };
}

function setupQuiz(bank, projectsById) {
  const byCategory = new Map([["", bank]]);
  for (const question of bank) {
    const categories = new Set(question.projectIds.map(id => projectsById.get(id).category));
    for (const category of categories) {
      if (!hasText(category)) continue;
      if (!byCategory.has(category)) byCategory.set(category, []);
      byCategory.get(category).push(question);
    }
  }
  let questions = bank;
  let index = 0;
  let score = 0;
  let answers = [];
  const storiesRequest = loadStories().catch(() => null);

  function renderResults() {
    const round = answers;
    const relatedIds = new Set(round.flatMap(({ question }) => question.projectIds));
    const storyStatus = get("result-story-status");
    const storyList = get("result-stories");
    const accuracy = (score / round.length * 100).toFixed(1).replace(/\.0$/, "");
    play.hidden = true;
    start.hidden = true;
    results.hidden = false;
    get("final-score").textContent = `${score} / ${round.length} 分 · 共 ${round.length} 题 · 正确率 ${accuracy}%`;
    get("answer-counts").textContent = `答对 ${score} 题 · 答错 ${round.length - score} 题`;
    get("answer-review").replaceChildren(...round.map(({ question, choice, correct, passed }) => {
      const item = element("li");
      const sources = element("ul");
      sources.append(...sourceItems(question.sources));
      item.append(
        element("strong", question.prompt),
        element("p", `${passed ? "回答正确" : "回答错误"} ｜ 你的答案：${choice.text} ｜ 正确答案：${correct.text}`),
        element("p", `解析：${question.explanation}`),
        sources
      );
      return item;
    }));
    get("result-projects").replaceChildren(...Array.from(relatedIds, id => {
      const project = projectsById.get(id);
      const item = element("li");
      item.append(
        element("strong", project.name),
        element("p", `${project.category} ｜ ${projectRegion(project)}`),
        readingLink("查看百科", "encyclopedia", id),
        readingLink("在地图中查看", "map", id)
      );
      return item;
    }));

    storyList.replaceChildren();
    storyStatus.hidden = false;
    storyStatus.textContent = "正在查找相关故事…";
    storiesRequest.then(stories => {
      if (results.hidden || answers !== round) return;
      if (!stories) {
        storyStatus.textContent = "相关故事暂时无法加载。";
        return;
      }
      const matches = new Map();
      for (const story of stories) {
        if (story && hasText(story.id) && Array.isArray(story.projectIds) &&
            story.projectIds.some(id => relatedIds.has(id))) matches.set(story.id, story);
      }
      storyStatus.textContent = matches.size ? "" : "本轮项目暂无关联故事。";
      storyStatus.hidden = matches.size > 0;
      const categoryLabels = new Map([["craft", "手工技艺"], ["performance", "表演艺术"]]);
      storyList.replaceChildren(...Array.from(matches.values(), story => {
        const item = element("li");
        item.append(
          element("strong", story.title),
          element("p", categoryLabels.get(story.category) ?? story.category),
          element("p", story.summary),
          readingLink("阅读故事", "stories", story.id)
        );
        return item;
      }));
    });
    get("results-title").focus();
  }

  function renderQuestion() {
    const question = questions[index];
    get("question-number").textContent = `第 ${index + 1}/${questions.length} 题`;
    get("current-score").textContent = `当前得分 ${score} 分`;
    progress.value = answers.length;
    get("question-title").textContent = question.prompt;
    get("question-project").textContent = question.projectIds.map(id => {
      const project = projectsById.get(id);
      return [project.name, project.category, projectRegion(project)].join(" ｜ ");
    }).join("；");
    options.replaceChildren(...question.options.map(choice => {
      const label = element("label");
      label.className = "answer-option";
      const input = element("input");
      input.type = "radio";
      input.name = "answer";
      input.value = choice.id;
      input.required = true;
      label.append(input, element("span", choice.text));
      return label;
    }));
    fields.disabled = false;
    submit.disabled = true;
    next.disabled = true;
    feedback.hidden = true;
    for (const id of ["feedback-result", "correct-answer", "answer-explanation", "answer-sources"]) get(id).replaceChildren();
    get("question-title").focus();
  }

  function begin() {
    history.replaceState(null, "");
    index = 0;
    score = 0;
    answers = [];
    get("answer-review").replaceChildren();
    get("final-score").textContent = "";
    start.hidden = true;
    results.hidden = true;
    play.hidden = false;
    renderQuestion();
  }

  function selectCategory(category) {
    questions = byCategory.get(category);
    get("question-total").textContent = `共 ${questions.length} 道题`;
    progress.max = questions.length;
  }

  const categoryChoices = get("challenge-categories");
  for (const [category, categoryQuestions] of byCategory) {
    const label = element("label");
    label.className = "category-option";
    const input = element("input");
    input.type = "radio";
    input.name = "challenge-category";
    input.value = category;
    input.checked = category === "";
    label.append(input, `${category || "全部"} · ${categoryQuestions.length} 题`);
    categoryChoices.append(label);
  }
  categoryChoices.addEventListener("change", event => selectCategory(event.target.value));
  selectCategory("");
  get("start-quiz").addEventListener("click", begin);
  get("restart-quiz").addEventListener("click", begin);
  get("choose-category").addEventListener("click", () => {
    history.replaceState(null, "");
    results.hidden = true;
    start.hidden = false;
    categoryChoices.querySelector(":checked").focus();
  });
  form.addEventListener("change", () => {
    if (answers.length === index) submit.disabled = !form.querySelector("input:checked");
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (play.hidden || answers.length !== index) return;
    const question = questions[index];
    const choice = question.options.find(option => option.id === form.querySelector("input:checked")?.value);
    if (!choice) return;
    const answer = answerRecord(question, choice);
    answers.push(answer);
    const { correct, passed } = answer;
    if (passed) score += 1;
    get("current-score").textContent = `当前得分 ${score} 分`;
    progress.value = answers.length;
    fields.disabled = true;
    submit.disabled = true;
    get("feedback-result").textContent = passed ? "回答正确" : "回答错误";
    get("correct-answer").textContent = `正确答案：${correct.text}`;
    get("answer-explanation").textContent = question.explanation;
    get("answer-sources").replaceChildren(...sourceItems(question.sources));
    next.textContent = index + 1 === questions.length ? "查看成绩" : "下一题";
    next.disabled = false;
    feedback.hidden = false;
    next.focus();
  });
  next.addEventListener("click", () => {
    if (play.hidden || answers.length !== index + 1) return;
    if (++index < questions.length) {
      renderQuestion();
      return;
    }
    history.replaceState({
      quizResult: {
        category: categoryChoices.querySelector(":checked").value,
        selections: answers.map(({ question, choice }) => [question.id, choice.id])
      }
    }, "");
    renderResults();
  });
  status.hidden = true;
  const saved = history.state?.quizResult;
  const savedQuestions = byCategory.get(saved?.category);
  if (savedQuestions && Array.isArray(saved.selections) && saved.selections.length === savedQuestions.length) {
    const restored = savedQuestions.map((question, i) => {
      const [id, optionId] = Array.isArray(saved.selections[i]) ? saved.selections[i] : [];
      const choice = question.options.find(option => option.id === optionId);
      return id === question.id && choice ? answerRecord(question, choice) : null;
    });
    if (restored.every(Boolean)) {
      for (const input of categoryChoices.querySelectorAll("input")) input.checked = input.value === saved.category;
      selectCategory(saved.category);
      answers = restored;
      score = restored.filter(answer => answer.passed).length;
      renderResults();
      return;
    }
  }
  start.hidden = false;
}

get("challenge-home").href = routeUrl("home");
renderNavigation(document.querySelector("[data-navigation]"), "challenge");

try {
  const [questions, projects] = await Promise.all([loadQuestions(), loadHeritageData()]);
  const projectsById = new Map(projects.map(project => [project.id, project]));
  validateQuestions(questions, projectsById);
  setupQuiz(questions, projectsById);
} catch (error) {
  status.textContent = `暂时无法开始挑战。${error.message}`;
}
