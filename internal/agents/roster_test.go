package agents

func init() {
	if err := Use(TestConfig()); err != nil {
		panic(err)
	}
}
