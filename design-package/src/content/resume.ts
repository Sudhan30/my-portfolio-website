export type ResumeLens = 'platform' | 'ai' | 'leadership';

export interface ResumeBullet {
  id: string;
  text: string;
  lenses: ResumeLens[];
  systems?: string[];
  caseStudySlug?: string;
}

export interface ResumeRole {
  id: string;
  company: string;
  title: string;
  dates: string;
  location: string;
  summary?: string;
  bullets: ResumeBullet[];
}

export interface ResumeSkillGroup {
  category: string;
  lenses: ResumeLens[];
  items: string[];
}

export interface ResumeCertification {
  name: string;
  issuer: string;
  date: string;
}

export interface ResumeEducation {
  degree: string;
  institution: string;
  date: string;
}

export interface ResumeData {
  header: {
    name: string;
    title: string;
    location: string;
    website: string;
    github: string;
    linkedin: string;
    blog: string;
  };
  summaries: Record<'all' | ResumeLens, string>;
  metrics: Array<{
    value: string;
    label: string;
    scope: string;
  }>;
  experience: ResumeRole[];
  skills: ResumeSkillGroup[];
  certifications: ResumeCertification[];
  education: ResumeEducation[];
}

export const RESUME: ResumeData = {
  header: {
    name: 'Sudharsana Rajasekaran',
    title: 'Staff Data Engineer',
    location: 'Fremont / Sunnyvale, CA',
    website: 'https://sudharsana.dev',
    github: 'https://github.com/Sudhan30',
    linkedin: 'https://www.linkedin.com/in/sudharsanarajasekaran',
    blog: 'https://blog.sudharsana.dev',
  },
  summaries: {
    all: 'Staff Data Engineer with 10+ years taking data and AI systems from conception to production across retail, tech, and telecom. Own Walmart’s revenue-critical B2B data platform (SalesTech, MarTech, and Fraud & Strategy) spanning 50+ production pipelines and $750M+ in order GMV, while shipping production agentic GenAI on LangGraph grounded in curated entity, behavior, and intent datasets.',
    platform:
      'Staff Data Engineer with 10+ years architecting large-scale batch and streaming data platforms across retail, tech, and telecom. Own 50+ production pipelines on Spark/Scala, Airflow, Kafka, and GCP (BigQuery, Dataproc) surfacing $750M+ GMV, 1.8M resolved B2B organizations, and production fraud decisioning.',
    ai: 'Staff Data Engineer & Applied AI builder shipping production agentic GenAI on LangGraph, MCP, and curated enterprise data foundations. Built Walmart’s B2B Sales and Marketing multi-agent workflows, customer-facing GenAI evaluation and telemetry loops, and LLM-powered PRD readiness tooling.',
    leadership:
      'Technical owner and L2/L3 escalation commander across revenue-critical data and AI systems. Partner directly with Sales, Marketing, Fraud, and RevOps leadership to translate ambiguous business goals into durable platforms, freshness SLOs, and measurable revenue impact.',
  },
  metrics: [
    {
      value: '50+',
      label: 'Production pipelines',
      scope: 'Walmart B2B SalesTech, MarTech & Fraud',
    },
    {
      value: '1.8M',
      label: 'Resolved B2B organizations',
      scope: 'Golden record for 150+ stakeholders',
    },
    {
      value: '$750M+',
      label: 'Order GMV surfaced',
      scope: 'Bidirectional CRM & revenue intelligence',
    },
    {
      value: '$50M+',
      label: 'Affiliate annual run rate',
      scope: 'Scaled from 4.9M visits / $5.4M year-1 GMV',
    },
  ],
  experience: [
    {
      id: 'walmart',
      company: 'Walmart Global Tech',
      title: 'Staff Data Engineer',
      dates: 'Mar 2022 to Present',
      location: 'Sunnyvale, CA',
      bullets: [
        {
          id: 'wm-platform',
          text: 'Own the B2B revenue intelligence platform: bidirectional real-time and batch Salesforce pipelines (Spark/Scala, NiFi, Pub/Sub, Structured Streaming, Airflow, Bulk API) syncing a CRM estate of tens of millions of records and surfacing $750M+ GMV for sales dashboards, segmentation, and executive reporting.',
          lenses: ['platform', 'leadership'],
          systems: ['Spark/Scala', 'Airflow', 'Salesforce Pub/Sub', 'BigQuery'],
          caseStudySlug: 'data-platform',
        },
        {
          id: 'wm-gtm-agents',
          text: 'Ship production agentic GenAI for B2B go-to-market: designed and deployed a Sales Agent and Marketing Agent on LangGraph as multi-agent workflows grounded in curated behavior, intent, and engagement datasets, giving Sales, Marketing, and RevOps conversational answers and next-best-action recommendations.',
          lenses: ['ai', 'platform'],
          systems: ['LangGraph', 'Vertex AI', 'BigQuery'],
          caseStudySlug: 'gtm-agents',
        },
        {
          id: 'wm-identity',
          text: 'Architected the B2B customer golden record identity system, consolidating tens of millions of source records from third-party and internal providers into 1.8M distinct organizations via fuzzy address and name matching, now the source of truth for 150+ sales, marketing, and fraud stakeholders and the grounding layer for GTM AI agents, with privacy-compliant deletion and retention workflows.',
          lenses: ['platform', 'ai', 'leadership'],
          systems: ['Spark', 'Entity Resolution', 'BigQuery'],
          caseStudySlug: 'customer-identity',
        },
        {
          id: 'wm-genai-eval',
          text: 'Built the evaluation and telemetry loop for the company’s customer-facing GenAI assistant: instrumented web and mobile surfaces, mined conversation logs for B2B intent signals, and converted field usage patterns into agent design decisions and product strategy.',
          lenses: ['ai', 'leadership'],
          systems: ['LLM Telemetry', 'Evaluation'],
        },
        {
          id: 'wm-prd-tool',
          text: 'Took an LLM-powered PRD validation tool from prototype to adopted internal product, scoring product requirements for data and AI readiness before engineering investment.',
          lenses: ['ai', 'leadership'],
          systems: ['LLM Pipelines', 'Prompt Engineering'],
        },
        {
          id: 'wm-affiliate',
          text: 'Independently designed, built, and deployed the affiliate marketing data pipeline end to end, driving 4.9M new customer visits and $5.4M GMV in its first production year and scaling to a $50M+ annual run rate, establishing affiliates as a core new-customer acquisition channel.',
          lenses: ['platform'],
          systems: ['Airflow', 'Spark', 'BigQuery'],
          caseStudySlug: 'affiliate-pipeline',
        },
        {
          id: 'wm-attribution',
          text: 'Led technical discovery with sales leadership to define how conversion credit works for B2B: designed and shipped the last-touch attribution methodology end to end across the entire B2B customer base, lifting capture from ~35% toward a 95% target.',
          lenses: ['platform', 'leadership'],
          systems: ['SQL', 'Spark', 'Attribution'],
        },
        {
          id: 'wm-lead-intel',
          text: 'Unblocked Marketing and RevOps with automated lead intelligence: an industry classification engine (93% accuracy blending firmographic signals, NAICS rules, and similarity-scored matching) plus multi-tier lead-source tagging over four vendor sources, auto-routing 14K+ inbound leads.',
          lenses: ['platform', 'ai'],
          systems: ['Python', 'Classification', 'Salesforce'],
        },
        {
          id: 'wm-fraud',
          text: 'Modernized B2B business verification and fraud vetting by integrating ML-based fraud scoring at signup and device intelligence signals, raising device profile coverage from ~50% to 95%+ and hardening the vetting stack with a fault-tolerant caching layer for disaster recovery.',
          lenses: ['platform', 'ai'],
          systems: ['ML Scoring', 'Disaster Recovery Cache'],
        },
        {
          id: 'wm-reliability',
          text: 'Own reliability, data quality, and freshness SLOs for revenue-critical pipelines spanning CRM, executive revenue reporting, and fraud decisioning: led P0/P1 incident command as the L2/L3 escalation owner, drove post-incident reviews into durable systemic fixes, and built automated validation and alerting.',
          lenses: ['platform', 'leadership'],
          systems: ['Freshness SLOs', 'Incident Command'],
        },
      ],
    },
    {
      id: 'google',
      company: 'Google (Contract)',
      title: 'Data Engineer',
      dates: 'Aug 2020 to Mar 2022',
      location: 'Sunnyvale, CA',
      bullets: [
        {
          id: 'go-etl',
          text: 'Built a Python ETL framework automating extraction, cleansing, and standardization of data from 700+ field data collection sheets into a centralized reporting layer used to plan global data center construction.',
          lenses: ['platform'],
          systems: ['Python', 'ETL'],
        },
        {
          id: 'go-hdfs',
          text: 'Optimized a company-wide Python data loading utility (HDFS to Google Sheets) to run 10x faster, adopted across Google’s Data Center organization for daily operational data delivery.',
          lenses: ['platform'],
          systems: ['Python', 'HDFS'],
        },
        {
          id: 'go-supply',
          text: 'Built the end-to-end data solution behind purchase order and vendor invoice reporting for Google’s worldwide data center supply chain, from ingestion and modeling through the reporting layer.',
          lenses: ['platform'],
          systems: ['SQL', 'Data Modeling'],
        },
        {
          id: 'go-migration',
          text: 'Led a platform migration spanning 13 data objects, 40+ data tables, and 48 reports, integrating 4 boundary systems into the new environment.',
          lenses: ['platform', 'leadership'],
          systems: ['Migration', 'Boundary Systems'],
        },
        {
          id: 'go-bi',
          text: 'Delivered curated, analysis-ready datasets in SQL and Python powering self-service Tableau reporting for supply chain and infrastructure stakeholders.',
          lenses: ['platform'],
          systems: ['SQL', 'Python', 'Tableau'],
        },
      ],
    },
    {
      id: 'ericsson',
      company: 'Ericsson',
      title: 'Data Analyst Intern',
      dates: 'Sep 2019 to May 2020',
      location: 'Plano, TX',
      bullets: [
        {
          id: 'er-reporting',
          text: 'Automated analytical reporting across multiple network sites to support 11 teams, saving 12 to 15 hours per week.',
          lenses: ['platform'],
          systems: ['Python', 'Automation'],
        },
        {
          id: 'er-lake',
          text: 'Integrated web-scraped third-party data with existing tower data in the data lake, eliminating discrepancies and preventing revenue loss.',
          lenses: ['platform'],
          systems: ['Data Lake', 'ETL'],
        },
        {
          id: 'er-cv',
          text: 'Deployed TensorFlow computer vision models to detect cars, objects, and poles for 5G rollout planning, and automated image labeling via feature matching, cutting manual effort by 50%.',
          lenses: ['ai'],
          systems: ['TensorFlow', 'Computer Vision'],
        },
      ],
    },
    {
      id: 'cognizant',
      company: 'Cognizant Technology Solutions',
      title: 'Business Intelligence Consultant',
      dates: 'Jun 2014 to Jun 2018',
      location: 'Chennai, India',
      bullets: [
        {
          id: 'co-lead',
          text: 'Led a team of 10 developers on a $5M engagement, owning client-facing, end-to-end BI delivery across four verticals: automotive, pharmaceutical, retail, and entertainment.',
          lenses: ['leadership', 'platform'],
          systems: ['BI Delivery', 'Team Leadership'],
        },
        {
          id: 'co-etl',
          text: 'Built an SQL ETL framework parsing unstructured helpdesk data into structured tables, improving overall ticket resolution volume by ~30%.',
          lenses: ['platform'],
          systems: ['SQL', 'ETL'],
        },
        {
          id: 'co-migrate',
          text: 'Translated business requirements into data solutions and led the migration of legacy reporting platforms, including three mobile dashboards.',
          lenses: ['platform', 'leadership'],
          systems: ['Migration', 'Mobile BI'],
        },
      ],
    },
  ],
  skills: [
    {
      category: 'Programming',
      lenses: ['platform', 'ai'],
      items: ['Python', 'Scala', 'Java', 'SQL'],
    },
    {
      category: 'GenAI & Agentic AI',
      lenses: ['ai'],
      items: [
        'LangGraph',
        'Multi-Agent Orchestration',
        'MCP (Model Context Protocol)',
        'RAG & Vector Databases',
        'LLM Data Pipelines',
        'Langfuse',
        'Prompt Engineering',
        'AI-Assisted Development',
      ],
    },
    {
      category: 'Big Data & Compute',
      lenses: ['platform'],
      items: [
        'Apache Spark (Core, SQL, PySpark, Structured Streaming)',
        'Databricks',
        'Snowflake',
        'Apache Beam',
        'Hadoop',
        'Hive',
        'Flink',
        'Trino/Presto',
        'Apache Iceberg',
        'Apache Hudi',
        'Delta Lake',
      ],
    },
    {
      category: 'Streaming & Orchestration',
      lenses: ['platform'],
      items: ['Kafka', 'Airflow', 'Dagster', 'Apache NiFi', 'Salesforce Pub/Sub'],
    },
    {
      category: 'Cloud & Infrastructure',
      lenses: ['platform', 'ai'],
      items: [
        'GCP (BigQuery, Dataproc, Dataflow, Vertex AI, Pub/Sub, Cloud Composer, GCS, Cloud SQL, AlloyDB)',
        'AWS (S3)',
        'Azure SQL',
        'Docker',
        'Kubernetes',
        'Terraform',
      ],
    },
    {
      category: 'Databases & Observability',
      lenses: ['platform'],
      items: [
        'PostgreSQL',
        'MySQL',
        'Microsoft SQL Server',
        'MongoDB',
        'ClickHouse',
        'Prometheus',
        'Grafana',
        'OpenTelemetry',
      ],
    },
    {
      category: 'ML Data Engineering',
      lenses: ['ai', 'platform'],
      items: [
        'Feature Engineering',
        'ML-Ready Dataset Curation',
        'Fraud & Risk Model Integration',
        'FastAPI / Flask',
        'MLflow',
        'scikit-learn',
        'PyTorch',
        'A/B Testing',
      ],
    },
    {
      category: 'Data Practices & Leadership',
      lenses: ['platform', 'leadership'],
      items: [
        'Data Platform Architecture',
        'Dimensional & Lakehouse Modeling',
        'dbt',
        'Data Quality & Freshness SLOs',
        'Data Governance & Lineage',
        'P0/P1 Incident Command',
        'Salesforce CRM & Bulk API',
        'Looker',
        'Tableau',
      ],
    },
  ],
  certifications: [
    {
      name: 'Google Cloud Certified Professional Data Engineer',
      issuer: 'Google Cloud',
      date: 'June 2026',
    },
  ],
  education: [
    {
      degree: 'M.S. in Business Analytics (Data Science)',
      institution: 'The University of Texas at Dallas',
      date: 'May 2020',
    },
    {
      degree: 'B.E. in Electronics & Communication Engineering',
      institution: 'Anna University',
      date: 'April 2014',
    },
  ],
};
