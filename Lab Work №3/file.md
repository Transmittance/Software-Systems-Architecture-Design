```mermaid
erDiagram
publishers ||--o{ users : "сотрудники"
publishers ||--o{ articles : "владеет"
users |o--o{ articles : "автор"
images ||--o{ articles : "обложка (background)"
images |o--o{ articles : "foreground"
images |o--o{ articles : "header"
articles ||--o{ article_tags : "имеет"
tags ||--o{ article_tags : "используется"
articles ||--o{ article_faqs : "имеет"
faqs ||--o{ article_faqs : "используется"
articles ||--o{ related_articles : "статья"
articles ||--o{ related_articles : "похожая"
articles ||--o{ reviews : "проверки"
users ||--o{ reviews : "проверяет"

    publishers {
        uuid id PK
        varchar(200) name UK "NOT NULL"
    }
    users {
        uuid id PK
        uuid publisher_id FK "NULL, у админа пусто"
        varchar(255) email UK "NOT NULL"
        varchar(20) role "NOT NULL"
        boolean is_author "NOT NULL"
        varchar(150) author_name "NULL"
    }
    images {
        uuid id PK
        varchar(500) url "NOT NULL"
        boolean is_generated "NOT NULL"
    }
    tags {
        uuid id PK
        varchar(100) name "NOT NULL"
        varchar(100) slug UK "NOT NULL"
    }
    faqs {
        uuid id PK
        varchar(500) question "NOT NULL"
        text answer "NOT NULL"
    }
    articles {
        uuid id PK
        uuid publisher_id FK "NOT NULL"
        uuid author_id FK "NULL"
        uuid background_image_id FK "NOT NULL"
        uuid foreground_image_id FK "NULL"
        uuid header_image_id FK "NULL"
        varchar(150) title "NOT NULL"
        varchar(150) slug UK "NOT NULL"
        text description "NULL"
        text text "NULL"
        varchar(500) canonical_url "NULL"
        varchar(20) status "NOT NULL"
        varchar(255) seo_title "NULL"
        varchar(500) seo_description "NULL"
        timestamp publish_at "NULL"
        timestamp published_at "NULL"
        timestamp created_at "NOT NULL"
        timestamp updated_at "NOT NULL"
    }
    article_tags {
        uuid article_id PK, FK
        uuid tag_id PK, FK
    }
    article_faqs {
        uuid article_id PK, FK
        uuid faq_id PK, FK
    }
    related_articles {
        uuid article_id PK, FK
        uuid related_article_id PK, FK
    }
    reviews {
        uuid id PK
        uuid article_id FK "NOT NULL"
        uuid reviewer_id FK "NOT NULL"
        varchar(10) decision "NOT NULL"
        text reason "NULL"
        timestamp created_at "NOT NULL"
    }
```