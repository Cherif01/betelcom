import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DetailEvolutionProcessComponent } from './detail-evolution-process.component';

describe('DetailEvolutionProcessComponent', () => {
  let component: DetailEvolutionProcessComponent;
  let fixture: ComponentFixture<DetailEvolutionProcessComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DetailEvolutionProcessComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(DetailEvolutionProcessComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
