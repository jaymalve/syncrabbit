#!/bin/sh
psql postgresql://postgres:test@127.0.0.1:5434/syncrabbit_test -q -c "drop table if exists todos; create table todos(id serial primary key, title text not null, completed boolean not null default false, created_at timestamptz default now()); ${FULL:+alter table todos replica identity full;} insert into todos(title) select 'seed '||g from generate_series(1,${SEED:-50}) g;"
