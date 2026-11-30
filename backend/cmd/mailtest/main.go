package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"khlc-backend/internal/config"
	"khlc-backend/internal/mailer"
)

func main() {
	to := "ifeanyireed@gmail.com"
	if len(os.Args) > 1 {
		to = os.Args[1]
	}
	cfg := config.Load()
	m := mailer.New(mailer.Config{
		Host:        cfg.SMTPHost,
		Port:        cfg.SMTPPort,
		User:        cfg.SMTPUser,
		Pass:        cfg.SMTPPass,
		From:        cfg.SMTPFrom,
		FrontendURL: cfg.FrontendURL,
	})
	fmt.Printf("SMTP host=%s port=%s user=%s configured=%v\n", cfg.SMTPHost, cfg.SMTPPort, cfg.SMTPUser, m.IsConfigured())
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	if err := m.SendTestEmail(ctx, to); err != nil {
		fmt.Println("SEND FAILED:", err)
		os.Exit(1)
	}
	fmt.Println("SEND OK ->", to)
}
