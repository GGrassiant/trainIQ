# This file is auto-generated from the current state of the database. Instead
# of editing this file, please use the migrations feature of Active Record to
# incrementally modify your database, and then regenerate this schema definition.
#
# This file is the source Rails uses to define your schema when running `bin/rails
# db:schema:load`. When creating a new database, `bin/rails db:schema:load` tends to
# be faster and is potentially less error prone than running all of your
# migrations from scratch. Old migrations may fail to apply correctly if those
# migrations use external dependencies or application code.
#
# It's strongly recommended that you check this file into your version control system.

ActiveRecord::Schema[8.1].define(version: 2026_12_19_000000) do
  # These are extensions that must be enabled in order to support this database
  enable_extension "pg_catalog.plpgsql"

  create_table "training_philosophies", force: :cascade do |t|
    t.uuid "athlete_id", null: false
    t.integer "active_days_per_week", null: false
    t.integer "cardio_sessions_per_week", null: false
    t.integer "strength_sessions_per_week", null: false
    t.datetime "created_at", null: false
    t.datetime "updated_at", null: false
    t.index ["athlete_id"], name: "index_training_philosophies_on_athlete_id", unique: true
    t.check_constraint "active_days_per_week >= 0 AND active_days_per_week <= 7", name: "training_philosophies_active_days_range"
    t.check_constraint "cardio_sessions_per_week >= 0", name: "training_philosophies_cardio_sessions_nonnegative"
    t.check_constraint "strength_sessions_per_week >= 0", name: "training_philosophies_strength_sessions_nonnegative"
  end
end
