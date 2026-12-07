package project

import (
	"strings"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/apierror"
)

const (
	twoWordsMessage   = "Por favor, digite ao menos duas palavras"
	requiredMessage   = "Por favor, digite ao menos uma palavra"
	dateMessage       = "Selecione uma data válida"
	favoriteMessage   = "Informe se o projeto é favorito"
	coverFileMessage  = "Escolha uma imagem .jpg ou .png de até 5 MB"
	coverAgainMessage = "Envie a imagem de novo"
)

func validate(in NewProject) (Project, apierror.Validation) {
	var errs apierror.Validation
	p := Project{
		Name:   strings.TrimSpace(in.Name),
		Client: strings.TrimSpace(in.Client),
	}
	p.NameKey = NameKey(p.Name)

	if len(strings.Fields(p.Name)) < 2 {
		errs = append(errs, apierror.FieldError{Field: "name", Code: "two_words", Message: twoWordsMessage})
	}
	if p.Client == "" {
		errs = append(errs, apierror.FieldError{Field: "client", Code: "required", Message: requiredMessage})
	}

	start, startErr := time.Parse(time.DateOnly, in.StartDate)
	if startErr != nil {
		errs = append(errs, apierror.FieldError{Field: "start_date", Code: "invalid_date", Message: dateMessage})
	}
	end, endErr := time.Parse(time.DateOnly, in.EndDate)
	if endErr != nil {
		errs = append(errs, apierror.FieldError{Field: "end_date", Code: "invalid_date", Message: dateMessage})
	}
	if startErr == nil && endErr == nil && end.Before(start) {
		errs = append(errs, apierror.FieldError{Field: "end_date", Code: "before_start", Message: dateMessage})
	}

	p.StartDate, p.EndDate = start, end
	return p, errs
}
