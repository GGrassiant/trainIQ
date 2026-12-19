class CreateTrainingPhilosophies < ActiveRecord::Migration[8.1]
  def change
    create_table :training_philosophies do |t|
      t.uuid :athlete_id, null: false
      t.integer :active_days_per_week, null: false
      t.integer :cardio_sessions_per_week, null: false
      t.integer :strength_sessions_per_week, null: false
      t.timestamps

      t.index :athlete_id, unique: true
      t.check_constraint "active_days_per_week BETWEEN 0 AND 7", name: "training_philosophies_active_days_range"
      t.check_constraint "cardio_sessions_per_week >= 0", name: "training_philosophies_cardio_sessions_nonnegative"
      t.check_constraint "strength_sessions_per_week >= 0", name: "training_philosophies_strength_sessions_nonnegative"
    end
  end
end
