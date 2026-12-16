type Status = 'draft' | 'approved' | 'published';

class Article {
  status: Status;
  publishedAt: Date | null = null;
  readonly id: string;
  readonly publisherId: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  constructor(id: string, publisherId: string, status: Status, seoTitle: string, seoDescription: string) {
    this.id = id; this.publisherId = publisherId; this.status = status;
    this.seoTitle = seoTitle; this.seoDescription = seoDescription;
  }
  publish(now: Date): void {
    if (this.status !== 'approved') throw new StateError(this.status);
    this.status = 'published';
    this.publishedAt = now;
  }
}

class NotFoundError extends Error {}
class StateError extends Error {}
class SeoError extends Error { errors: string[]; constructor(errors: string[]) { super('SEO'); this.errors = errors; } }

interface SeoRule { check(title: string, description: string): string | null; }

class LengthRule implements SeoRule {
  private pick: (t: string, d: string) => string; private label: string; private min: number; private max: number;
  constructor(pick: (t: string, d: string) => string, label: string, min: number, max: number) {
    this.pick = pick; this.label = label; this.min = min; this.max = max;
  }
  check(t: string, d: string): string | null {
    const n = this.pick(t, d).length;
    return n < this.min || n > this.max ? `${this.label}: длина ${n}, нужно ${this.min}–${this.max}` : null;
  }
}

class SeoValidator {
  private rules: SeoRule[];
  constructor(rules: SeoRule[]) { this.rules = rules; }
  validate(seoTitle: string, seoDescription: string) {
    const errors = this.rules.map((r) => r.check(seoTitle, seoDescription)).filter((e) => e !== null);
    return { valid: errors.length === 0, errors };
  }
}

interface ArticleReader { findById(articleId: string, publisherId: string): Promise<Article | null>; }
interface ArticleWriter { save(article: Article): Promise<void>; }

class InMemoryRepo implements ArticleReader, ArticleWriter {
  private items = new Map<string, Article>();
  constructor(list: Article[]) { list.forEach((a) => this.items.set(a.id, a)); }
  async findById(id: string, publisherId: string) {
    const a = this.items.get(id);
    return a && a.publisherId === publisherId ? a : null;
  }
  async save(a: Article) { this.items.set(a.id, a); }
}

interface MongoLike { findOne(f: object): Promise<any>; updateOne(f: object, u: object): Promise<unknown>; }
class MongoRepo implements ArticleReader, ArticleWriter {
  private col: MongoLike;
  constructor(col: MongoLike) { this.col = col; }
  async findById(id: string, publisherId: string) {
    const d = await this.col.findOne({ _id: id, publisherId });
    return d ? new Article(d._id, d.publisherId, d.status, d.seoTitle, d.seoDescription) : null;
  }
  async save(a: Article) { await this.col.updateOne({ _id: a.id }, { $set: { status: a.status, publishedAt: a.publishedAt } }); }
}

class PublishService {
  private reader: ArticleReader; private writer: ArticleWriter; private seo: SeoValidator;
  constructor(reader: ArticleReader, writer: ArticleWriter, seo: SeoValidator) {
    this.reader = reader; this.writer = writer; this.seo = seo;
  }
  async publish(articleId: string, publisherId: string) {
    const article = await this.reader.findById(articleId, publisherId);
    if (!article) throw new NotFoundError();
    const result = this.seo.validate(article.seoTitle, article.seoDescription);
    if (!result.valid) throw new SeoError(result.errors);
    article.publish(new Date());
    await this.writer.save(article);
    return { id: article.id, status: article.status, publishedAt: article.publishedAt };
  }
}

class ArticleController {
  private service: PublishService;
  constructor(service: PublishService) { this.service = service; }
  async publish(articleId: string, publisherId: string) {
    try { return { status: 200, body: await this.service.publish(articleId, publisherId) }; }
    catch (e) {
      if (e instanceof SeoError) return { status: 422, body: { errors: e.errors } };
      if (e instanceof NotFoundError) return { status: 404, body: { error: 'Статья не найдена' } };
      if (e instanceof StateError) return { status: 409, body: { error: 'Неверный статус статьи' } };
      throw e;
    }
  }
}

// Проверка
const goodDesc = 'x'.repeat(155);
const rules: SeoRule[] = [
  new LengthRule((t) => t, 'SEO-заголовок', 1, 60),
  new LengthRule((_, d) => d, 'SEO-описание', 150, 160),
];
const repo = new InMemoryRepo([
  new Article('a1', 'p1', 'approved', 'Хороший заголовок', goodDesc),
  new Article('a2', 'p1', 'approved', 'т'.repeat(70), goodDesc),
]);
const controller = new ArticleController(new PublishService(repo, repo, new SeoValidator(rules)));

async function main() {
  const show = async (title: string, id: string, publisher: string) => {
    const r = await controller.publish(id, publisher);
    console.log(`${title}: ${r.status}`, JSON.stringify(r.body));
    return r.status;
  };
  const codes = [
    await show('успех            ', 'a1', 'p1'),
    await show('повторная        ', 'a1', 'p1'),
    await show('SEO не прошёл    ', 'a2', 'p1'),
    await show('чужой издатель   ', 'a2', 'p2'),
  ];
  if (codes.join() !== '200,409,422,404') throw new Error('Неожиданные коды: ' + codes.join());

  const docs = new Map([['m1', { _id: 'm1', publisherId: 'p1', status: 'approved', seoTitle: 'Заголовок', seoDescription: goodDesc }]]);
  const mongo = new MongoRepo({
    findOne: async (f: any) => (docs.get(f._id)?.publisherId === f.publisherId ? { ...docs.get(f._id) } : null),
    updateOne: async (f: any, u: any) => { Object.assign(docs.get(f._id)!, (u as any).$set); },
  });
  const viaMongo = new ArticleController(new PublishService(mongo, mongo, new SeoValidator(rules)));
  console.log('через MongoRepo  :', (await viaMongo.publish('m1', 'p1')).status);

  const noExclamation: SeoRule = { check: (t) => (t.includes('!') ? 'без «!» в заголовке' : null) };
  console.log('новое правило    :', new SeoValidator([...rules, noExclamation]).validate('Ура!', goodDesc).errors);
}
main();